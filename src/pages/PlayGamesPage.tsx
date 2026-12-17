import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Anchor,
  ArrowRight,
  Award,
  Bird,
  Bookmark,
  BookmarkCheck,
  Box,
  Brain,
  Candy,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Coffee,
  Coins,
  Copy,
  Crosshair,
  Crown,
  CupSoda,
  Dices,
  Disc3,
  Droplets,
  Flame,
  Gamepad2,
  Gift,
  Grid3X3,
  Hand,
  Heart,
  HelpCircle,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Music,
  Navigation,
  PackageOpen,
  Palette,
  Pause,
  Pickaxe,
  Play,
  RotateCcw,
  Scissors,
  ScrollText,
  Search,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Sprout,
  Swords,
  Target,
  Ticket,
  Trophy,
  Truck,
  Type,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  buildCanonicalShareUrl,
  canUseNativeShare,
  copyShareText,
} from '../lib/socialShare';
import { SocialShareBar } from '../components/SocialShareBar';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import type { Product } from '../context/StoreContext';
import {
  DEFAULT_GAME_CONFIGS,
  DEFAULT_GAME_REWARDS,
  GAME_CATEGORIES,
  GAME_CATEGORY_MAP,
  GAME_URL_SLUGS,
  TOTAL_GAMES_COUNT,
  resolveGameKeyFromParam,
  type GameCategoryKey,
  type GameConfigRecord,
  type GameKey,
  type GameRewardClaimRecord,
  type GameRewardRecord,
} from '../lib/gamesCatalog';
import { isLegacyBoilerplateRewardSet } from '../lib/diverseGameRewards';
import { MediaImage } from '../components/MediaImage';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { DailyCheckinGame } from '../components/DailyCheckinGame';
import { RoarDailyQuestPassport } from '../components/RoarDailyQuestPassport';
import { GameDuelChallengeBanner, type IncomingDuel } from '../components/GameDuelChallengeBanner';
import { ReferralMilestoneBar } from '../components/ReferralMilestoneBar';
import { WeeklyTournamentHub } from '../components/WeeklyTournamentHub';
import { WeeklyNeighborLeagueCard } from '../components/WeeklyNeighborLeagueCard';
import { CommunityReferralHub } from '../components/games/CommunityReferralHub';
import { FireworksOverlay } from '../components/games/FireworksOverlay';
import { RoarArmoryModal } from '../components/games/RoarArmoryModal';
import {
  DJ_SOUNDTRACKS,
  gameSound,
  type DjTrackId,
} from '../components/games/RoarGamesSound';
import {
  getGameThemeSpec,
  roarGameThemeMusic,
} from '../components/games/RoarGameThemeMusic';
import { ensureLoudspeakerAudioSession } from '../lib/mobileLoudspeakerAudio';
import {
  LiveAudioEqBars,
  RoarStageVfxOverlay,
  type GraphicsQualityMode,
} from '../components/games/RoarStageVfxOverlay';
import {
  GameCampaignArenaBar,
  StageClearVictoryModal,
} from '../components/games/GameCampaignArenaBar';
import { RoarArcadeMasteryBar } from '../components/games/RoarArcadeMasteryBar';
import {
  claimDailyArcadeMission,
  loadArcadeMasteryState,
  recordArcadeMatchResult,
  type ArcadeMasteryState,
  type DailyArcadeMission,
} from '../lib/arcadeMasteryEngine';
import {
  evaluateCampaignRun,
  getDifficultyMeta,
  getStageMeta,
  loadGameCampaign,
  saveGameCampaignSelection,
  type CampaignDifficultyId,
  type CampaignEvaluationResult,
  type GameCampaignRecord,
} from '../lib/gameCampaignEngine';
import {
  resetGamePauseState,
  setGamePaused,
  subscribeGamePause,
  toggleGamePause,
} from '../lib/gamePauseController';
import {
  computeArmoryBuffs,
  loadArmoryState,
  saveArmoryState,
  type ArmoryState,
} from '../lib/gameArmory';
import { subscribeFirebaseAuth } from '../lib/firebaseClient';
import {
  loadCloudArmoryState,
  loadCloudGameProgressHub,
  loadLocalGameProgressHub,
  mergeArmoryCloudState,
  mergeGameProgressMaps,
  saveLocalGameProgressHub,
  syncCloudArmoryState,
  syncCloudGameProgressHub,
  type SavedGameProgressEntry,
} from '../lib/growthCloudService';

import {
  isDynamicImportError,
  lazyNamedWithRetry,
  lazyWithRetry,
} from '../lib/lazyWithRetry';

class GameStageErrorBoundary extends React.Component<
  { children: React.ReactNode; gameKey: string; lang: string },
  { error: Error | null; retryCount: number }
> {
  constructor(props: { children: React.ReactNode; gameKey: string; lang: string }) {
    super(props);
    this.state = { error: null, retryCount: 0 };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { gameKey: string }) {
    if (prevProps.gameKey !== this.props.gameKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      const isEn = this.props.lang === 'en';
      const isChunk = isDynamicImportError(this.state.error);
      return (
        <div className="py-12 px-4 text-center space-y-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
          <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            {isChunk
              ? isEn
                ? 'Game module is refreshing...'
                : 'Đang đồng bộ lại mô-đun trò chơi...'
              : isEn
                ? 'Unable to load this mini-game'
                : 'Không thể nạp trò chơi này'}
          </p>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-md mx-auto">
            {isEn
              ? 'Please retry loading the game or refresh the page to fetch the latest build.'
              : 'Kết nối tải game vừa tạm gián đoạn. Nhấn Thử tải lại hoặc làm mới trang để vào game ngay.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState((s) => ({ error: null, retryCount: s.retryCount + 1 }))}
              className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
            >
              {isEn ? 'Retry Game' : 'Thử tải lại game'}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg border border-[#202020]/20 dark:border-white/20 text-xs font-semibold cursor-pointer"
            >
              {isEn ? 'Reload Page' : 'Tải lại trang'}
            </button>
          </div>
        </div>
      );
    }
    return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
  }
}

const LuckyWheelGame = lazyNamedWithRetry(() => import('../components/games/LuckyWheelGame'), 'LuckyWheelGame');
const ShakePhoneGame = lazyNamedWithRetry(() => import('../components/games/ShakePhoneGame'), 'ShakePhoneGame');
const FortuneStickGame = lazyNamedWithRetry(() => import('../components/games/FortuneStickGame'), 'FortuneStickGame');
const PersonalityQuizGame = lazyNamedWithRetry(() => import('../components/games/PersonalityQuizGame'), 'PersonalityQuizGame');
const MemoryMatchGame = lazyNamedWithRetry(() => import('../components/games/MemoryMatchGame'), 'MemoryMatchGame');
const HighlandHarvestGame = lazyNamedWithRetry(() => import('../components/games/HighlandHarvestGame'), 'HighlandHarvestGame');
const MysteryBoxGame = lazyNamedWithRetry(() => import('../components/games/MysteryBoxGame'), 'MysteryBoxGame');
const BlockBlastGame = lazyNamedWithRetry(() => import('../components/games/BlockBlastGame'), 'BlockBlastGame');
const ArrowCubeAwayV1 = lazyWithRetry(() => import('../games/arrow-cube-v1/App'));
const CandySagaGame = lazyNamedWithRetry(() => import('../components/games/CandySagaGame'), 'CandySagaGame');
const FruitNinjaGame = lazyNamedWithRetry(() => import('../components/games/FruitNinjaGame'), 'FruitNinjaGame');
const MergeCupGame = lazyNamedWithRetry(() => import('../components/games/MergeCupGame'), 'MergeCupGame');
const TripleTileGame = lazyNamedWithRetry(() => import('../components/games/TripleTileGame'), 'TripleTileGame');
const CoffeeLayerSortGame = lazyNamedWithRetry(() => import('../components/games/CoffeeLayerSortGame'), 'CoffeeLayerSortGame');
const BaristaRushGame = lazyNamedWithRetry(() => import('../components/games/BaristaRushGame'), 'BaristaRushGame');
const WoodBoltsGame = lazyNamedWithRetry(() => import('../components/games/WoodBoltsGame'), 'WoodBoltsGame');
const LatteArtGame = lazyNamedWithRetry(() => import('../components/games/LatteArtGame'), 'LatteArtGame');
const MasterRoasterGame = lazyNamedWithRetry(() => import('../components/games/MasterRoasterGame'), 'MasterRoasterGame');
const PhinStackGame = lazyNamedWithRetry(() => import('../components/games/PhinStackGame'), 'PhinStackGame');
const PinballGame = lazyNamedWithRetry(() => import('../components/games/PinballGame'), 'PinballGame');
const BeanDashGame = lazyNamedWithRetry(() => import('../components/games/BeanDashGame'), 'BeanDashGame');
const WordBrewGame = lazyNamedWithRetry(() => import('../components/games/WordBrewGame'), 'WordBrewGame');
const Roar2048Game = lazyNamedWithRetry(() => import('../components/games/Roar2048Game'), 'Roar2048Game');
const CoffeeConnectGame = lazyNamedWithRetry(() => import('../components/games/CoffeeConnectGame'), 'CoffeeConnectGame');
const RoarFarmGame = lazyNamedWithRetry(() => import('../components/games/RoarFarmGame'), 'RoarFarmGame');
const PhinDripGame = lazyNamedWithRetry(() => import('../components/games/PhinDripGame'), 'PhinDripGame');
const RoarPlinkoGame = lazyNamedWithRetry(() => import('../components/games/RoarPlinkoGame'), 'RoarPlinkoGame');
const RoarClawMachineGame = lazyNamedWithRetry(() => import('../components/games/RoarClawMachineGame'), 'RoarClawMachineGame');
const RoarCoffeeJamGame = lazyNamedWithRetry(() => import('../components/games/RoarCoffeeJamGame'), 'RoarCoffeeJamGame');
const RoarScratchCardGame = lazyNamedWithRetry(() => import('../components/games/RoarScratchCardGame'), 'RoarScratchCardGame');
const RoarBeatTapGame = lazyNamedWithRetry(() => import('../components/games/RoarBeatTapGame'), 'RoarBeatTapGame');
const RoarBubblePopGame = lazyNamedWithRetry(() => import('../components/games/RoarBubblePopGame'), 'RoarBubblePopGame');
const RoarBrickBreakerGame = lazyNamedWithRetry(() => import('../components/games/RoarBrickBreakerGame'), 'RoarBrickBreakerGame');
const RoarFlappyEagleGame = lazyNamedWithRetry(() => import('../components/games/RoarFlappyEagleGame'), 'RoarFlappyEagleGame');
const RoarSlitherBeanGame = lazyNamedWithRetry(() => import('../components/games/RoarSlitherBeanGame'), 'RoarSlitherBeanGame');
const RoarKnifeHitGame = lazyNamedWithRetry(() => import('../components/games/RoarKnifeHitGame'), 'RoarKnifeHitGame');
const RoarCutBeanGame = lazyNamedWithRetry(() => import('../components/games/RoarCutBeanGame'), 'RoarCutBeanGame');
const RoarZumaGame = lazyNamedWithRetry(() => import('../components/games/RoarZumaGame'), 'RoarZumaGame');
const RoarSurvivorGame = lazyNamedWithRetry(() => import('../components/games/RoarSurvivorGame'), 'RoarSurvivorGame');
const RoarHelixGame = lazyNamedWithRetry(() => import('../components/games/RoarHelixGame'), 'RoarHelixGame');
const RoarGoldMinerGame = lazyNamedWithRetry(() => import('../components/games/RoarGoldMinerGame'), 'RoarGoldMinerGame');
const RoarArcherGame = lazyNamedWithRetry(() => import('../components/games/RoarArcherGame'), 'RoarArcherGame');
const RoarMahjongGame = lazyNamedWithRetry(() => import('../components/games/RoarMahjongGame'), 'RoarMahjongGame');
const RoarMotorGame = lazyNamedWithRetry(() => import('../components/games/RoarMotorGame'), 'RoarMotorGame');
const RoarChessGame = lazyNamedWithRetry(() => import('../components/games/RoarChessGame'), 'RoarChessGame');
const RoarFishGame = lazyNamedWithRetry(() => import('../components/games/RoarFishGame'), 'RoarFishGame');
const RoarTowerGame = lazyNamedWithRetry(() => import('../components/games/RoarTowerGame'), 'RoarTowerGame');
const RoarBilliardsGame = lazyNamedWithRetry(() => import('../components/games/RoarBilliardsGame'), 'RoarBilliardsGame');
const RoarSlingshotGame = lazyNamedWithRetry(() => import('../components/games/RoarSlingshotGame'), 'RoarSlingshotGame');
const RoarSolitaireGame = lazyNamedWithRetry(() => import('../components/games/RoarSolitaireGame'), 'RoarSolitaireGame');
const RoarChessMasterGame = lazyNamedWithRetry(() => import('../components/games/RoarChessMasterGame'), 'RoarChessMasterGame');
const RoarTetrisGame = lazyNamedWithRetry(() => import('../components/games/RoarTetrisGame'), 'RoarTetrisGame');
const RoarDragonFlightGame = lazyNamedWithRetry(() => import('../components/games/RoarDragonFlightGame'), 'RoarDragonFlightGame');
const RoarTienLenGame = lazyNamedWithRetry(() => import('../components/games/RoarTienLenGame'), 'RoarTienLenGame');
const RoarXiangqiGame = lazyNamedWithRetry(() => import('../components/games/RoarXiangqiGame'), 'RoarXiangqiGame');
const RoarSudokuGame = lazyNamedWithRetry(() => import('../components/games/RoarSudokuGame'), 'RoarSudokuGame');
const RoarMinesweeperGame = lazyNamedWithRetry(() => import('../components/games/RoarMinesweeperGame'), 'RoarMinesweeperGame');
const RoarAirHockeyGame = lazyNamedWithRetry(() => import('../components/games/RoarAirHockeyGame'), 'RoarAirHockeyGame');
const RoarSkyJumpGame = lazyNamedWithRetry(() => import('../components/games/RoarSkyJumpGame'), 'RoarSkyJumpGame');
const RoarNeonDriftGame = lazyNamedWithRetry(() => import('../components/games/RoarNeonDriftGame'), 'RoarNeonDriftGame');
const RoarHighlandGolfGame = lazyNamedWithRetry(() => import('../components/games/RoarHighlandGolfGame'), 'RoarHighlandGolfGame');
const RoarPianoConcertGame = lazyNamedWithRetry(() => import('../components/games/RoarPianoConcertGame'), 'RoarPianoConcertGame');
const RoarNeonBowlingGame = lazyNamedWithRetry(() => import('../components/games/RoarNeonBowlingGame'), 'RoarNeonBowlingGame');
const RoarNeonMazeGame = lazyNamedWithRetry(() => import('../components/games/RoarNeonMazeGame'), 'RoarNeonMazeGame');
const RoarDunkRushGame = lazyNamedWithRetry(() => import('../components/games/RoarDunkRushGame'), 'RoarDunkRushGame');
const RoarNeonSaberGame = lazyNamedWithRetry(() => import('../components/games/RoarNeonSaberGame'), 'RoarNeonSaberGame');
const RoarSmashCourtGame = lazyNamedWithRetry(() => import('../components/games/RoarSmashCourtGame'), 'RoarSmashCourtGame');
const RoarHexaSortGame = lazyNamedWithRetry(() => import('../components/games/RoarHexaSortGame'), 'RoarHexaSortGame');
const RoarAstroBlasterGame = lazyNamedWithRetry(() => import('../components/games/RoarAstroBlasterGame'), 'RoarAstroBlasterGame');
const RoarSuikaDropGame = lazyNamedWithRetry(() => import('../components/games/RoarSuikaDropGame'), 'RoarSuikaDropGame');
const RoarPenaltyKingGame = lazyNamedWithRetry(() => import('../components/games/RoarPenaltyKingGame'), 'RoarPenaltyKingGame');
const RoarNutSortGame = lazyNamedWithRetry(() => import('../components/games/RoarNutSortGame'), 'RoarNutSortGame');
const RoarDartMasterGame = lazyNamedWithRetry(() => import('../components/games/RoarDartMasterGame'), 'RoarDartMasterGame');
const RoarRhythmChefGame = lazyNamedWithRetry(() => import('../components/games/RoarRhythmChefGame'), 'RoarRhythmChefGame');
const RoarOAnQuanGame = lazyNamedWithRetry(() => import('../components/games/RoarOAnQuanGame'), 'RoarOAnQuanGame');
const RoarLudoGame = lazyNamedWithRetry(() => import('../components/games/RoarLudoGame'), 'RoarLudoGame');
const RoarDripDrawGame = lazyNamedWithRetry(() => import('../components/games/RoarDripDrawGame'), 'RoarDripDrawGame');
const RoarEspressoPipeGame = lazyNamedWithRetry(() => import('../components/games/RoarEspressoPipeGame'), 'RoarEspressoPipeGame');
const RoarOthelloGame = lazyNamedWithRetry(() => import('../components/games/RoarOthelloGame'), 'RoarOthelloGame');
const RoarCaroMasterGame = lazyNamedWithRetry(() => import('../components/games/RoarCaroMasterGame'), 'RoarCaroMasterGame');
const RoarBauCuaGame = lazyNamedWithRetry(() => import('../components/games/RoarBauCuaGame'), 'RoarBauCuaGame');
const RoarCuppingLabGame = lazyNamedWithRetry(() => import('../components/games/RoarCuppingLabGame'), 'RoarCuppingLabGame');
const RoarRoastCurveGame = lazyNamedWithRetry(() => import('../components/games/RoarRoastCurveGame'), 'RoarRoastCurveGame');
const RoarWordSearchGame = lazyNamedWithRetry(() => import('../components/games/RoarWordSearchGame'), 'RoarWordSearchGame');
const RoarRoasteryTycoonGame = lazyNamedWithRetry(() => import('../components/games/RoarRoasteryTycoonGame'), 'RoarRoasteryTycoonGame');
const RoarRogueDeckGame = lazyNamedWithRetry(() => import('../components/games/RoarRogueDeckGame'), 'RoarRogueDeckGame');
const RoarDungeonRpgGame = lazyNamedWithRetry(() => import('../components/games/RoarDungeonRpgGame'), 'RoarDungeonRpgGame');
const RoarTacticsGridGame = lazyNamedWithRetry(() => import('../components/games/RoarTacticsGridGame'), 'RoarTacticsGridGame');
const RoarMetroidRunGame = lazyNamedWithRetry(() => import('../components/games/RoarMetroidRunGame'), 'RoarMetroidRunGame');
const RoarCyberVolleyGame = lazyNamedWithRetry(() => import('../components/games/RoarCyberVolleyGame'), 'RoarCyberVolleyGame');
const RoarBlackHoleGame = lazyNamedWithRetry(() => import('../components/games/RoarBlackHoleGame'), 'RoarBlackHoleGame');
const RoarGravityDashGame = lazyNamedWithRetry(() => import('../components/games/RoarGravityDashGame'), 'RoarGravityDashGame');
const RoarPlasmaBallzGame = lazyNamedWithRetry(() => import('../components/games/RoarPlasmaBallzGame'), 'RoarPlasmaBallzGame');
const RoarTaikoDrumGame = lazyNamedWithRetry(() => import('../components/games/RoarTaikoDrumGame'), 'RoarTaikoDrumGame');
const RoarLaserPrismGame = lazyNamedWithRetry(() => import('../components/games/RoarLaserPrismGame'), 'RoarLaserPrismGame');
const RoarBlackjackGame = lazyNamedWithRetry(() => import('../components/games/RoarBlackjackGame'), 'RoarBlackjackGame');
const RoarNonogramGame = lazyNamedWithRetry(() => import('../components/games/RoarNonogramGame'), 'RoarNonogramGame');
const RoarPressureDialGame = lazyNamedWithRetry(() => import('../components/games/RoarPressureDialGame'), 'RoarPressureDialGame');
const RoarLightsOutGame = lazyNamedWithRetry(() => import('../components/games/RoarLightsOutGame'), 'RoarLightsOutGame');
const RoarFarmGuardGame = lazyNamedWithRetry(() => import('../components/games/RoarFarmGuardGame'), 'RoarFarmGuardGame');
const RoarRoastCodeGame = lazyNamedWithRetry(() => import('../components/games/RoarRoastCodeGame'), 'RoarRoastCodeGame');
const RoarDominoGame = lazyNamedWithRetry(() => import('../components/games/RoarDominoGame'), 'RoarDominoGame');
const RoarCheckersGame = lazyNamedWithRetry(() => import('../components/games/RoarCheckersGame'), 'RoarCheckersGame');
const RoarConnectFourGame = lazyNamedWithRetry(() => import('../components/games/RoarConnectFourGame'), 'RoarConnectFourGame');
const RoarSimonBrewGame = lazyNamedWithRetry(() => import('../components/games/RoarSimonBrewGame'), 'RoarSimonBrewGame');
const RoarBaristaOrderRushGame = lazyNamedWithRetry(() => import('../components/games/RoarBaristaOrderRushGame'), 'RoarBaristaOrderRushGame');
const RoarMancalaGame = lazyNamedWithRetry(() => import('../components/games/RoarMancalaGame'), 'RoarMancalaGame');
const RoarSlidingPuzzleGame = lazyNamedWithRetry(() => import('../components/games/RoarSlidingPuzzleGame'), 'RoarSlidingPuzzleGame');
const RoarRoasteryReignGame = lazyNamedWithRetry(() => import('../components/games/RoarRoasteryReignGame'), 'RoarRoasteryReignGame');
const RoarPourOverBalanceGame = lazyNamedWithRetry(() => import('../components/games/RoarPourOverBalanceGame'), 'RoarPourOverBalanceGame');
const RoarCoffeeQuizDuelGame = lazyNamedWithRetry(() => import('../components/games/RoarCoffeeQuizDuelGame'), 'RoarCoffeeQuizDuelGame');
const RoarCoffeeFleetGame = lazyNamedWithRetry(() => import('../components/games/RoarCoffeeFleetGame'), 'RoarCoffeeFleetGame');
const RoarCoffeeWordleGame = lazyNamedWithRetry(() => import('../components/games/RoarCoffeeWordleGame'), 'RoarCoffeeWordleGame');
const RoarBeanYatzyGame = lazyNamedWithRetry(() => import('../components/games/RoarBeanYatzyGame'), 'RoarBeanYatzyGame');
const RoarFlavorStroopGame = lazyNamedWithRetry(() => import('../components/games/RoarFlavorStroopGame'), 'RoarFlavorStroopGame');
const RoarMathGridGame = lazyNamedWithRetry(() => import('../components/games/RoarMathGridGame'), 'RoarMathGridGame');
const RoarConveyorSortGame = lazyNamedWithRetry(() => import('../components/games/RoarConveyorSortGame'), 'RoarConveyorSortGame');
const RoarBrewDefenseGame = lazyNamedWithRetry(() => import('../components/games/RoarBrewDefenseGame'), 'RoarBrewDefenseGame');
const RoarBeanJumpGame = lazyNamedWithRetry(() => import('../components/games/RoarBeanJumpGame'), 'RoarBeanJumpGame');
const RoarEspressoRicochetGame = lazyNamedWithRetry(() => import('../components/games/RoarEspressoRicochetGame'), 'RoarEspressoRicochetGame');
const RoarRoastRhythmGame = lazyNamedWithRetry(() => import('../components/games/RoarRoastRhythmGame'), 'RoarRoastRhythmGame');
const RoarBeanChainGame = lazyNamedWithRetry(() => import('../components/games/RoarBeanChainGame'), 'RoarBeanChainGame');
const RoarBaristaSprintGame = lazyNamedWithRetry(() => import('../components/games/RoarBaristaSprintGame'), 'RoarBaristaSprintGame');
const RoarBeanCrosserGame = lazyNamedWithRetry(() => import('../components/games/RoarBeanCrosserGame'), 'RoarBeanCrosserGame');
const RoarBeanInvadersGame = lazyNamedWithRetry(() => import('../components/games/RoarBeanInvadersGame'), 'RoarBeanInvadersGame');
const RoarLatteSnakeGame = lazyNamedWithRetry(() => import('../components/games/RoarLatteSnakeGame'), 'RoarLatteSnakeGame');
const RoarCoffeePongGame = lazyNamedWithRetry(() => import('../components/games/RoarCoffeePongGame'), 'RoarCoffeePongGame');
const RoarEspressoTampGame = lazyNamedWithRetry(() => import('../components/games/RoarEspressoTampGame'), 'RoarEspressoTampGame');
const RoarTrayBalanceGame = lazyNamedWithRetry(() => import('../components/games/RoarTrayBalanceGame'), 'RoarTrayBalanceGame');
const RoarAromaFloodGame = lazyNamedWithRetry(() => import('../components/games/RoarAromaFloodGame'), 'RoarAromaFloodGame');
const RoarShelfSortGame = lazyNamedWithRetry(() => import('../components/games/RoarShelfSortGame'), 'RoarShelfSortGame');
const RoarMascotClashGame = lazyNamedWithRetry(() => import('../components/games/RoarMascotClashGame'), 'RoarMascotClashGame');
const RoarAromaScrambleGame = lazyNamedWithRetry(() => import('../components/games/RoarAromaScrambleGame'), 'RoarAromaScrambleGame');

interface RecentWinner {
  id: number;
  game_key: GameKey;
  display_name: string;
  reward_type: string;
  reward_label_vi: string;
  reward_label_en: string;
  gift_product_name_vi: string;
  gift_product_name_en: string;
  created_at: string;
}

const VALID_GAME_KEYS: GameKey[] = [
  'roarfrogger',
  'roarinvaders',
  'roarsnakegrid',
  'roarbreakmatch',
  'roartapbrew',
  'roarlattepour',
  'roarfloodfill',
  'roarmatchpair',
  'roarwarcard',
  'roardecoder',
  'roarbrewdef',
  'roarcafejump',
  'roarespressoshot',
  'roarmusicbeat',
  'roarflipsaga',
  'roarsprintcup',
  'roarbattleship',
  'roarwordle',
  'roaryatzy',
  'roarstroop',
  'roarkakuro',
  'roardashserve',
  'roarmancala',
  'roarsliding15',
  'roarkingdom',
  'roarscale',
  'roartrivia',
  'roardomino',
  'roarcheckers',
  'roarconnect4',
  'roarsimon',
  'roartyping',
  'roarblackjack',
  'roarnonogram',
  'roarpinpoint',
  'roarflipcard',
  'roarmole',
  'roarvault',
  'roarcybervolley',
  'roarholeio',
  'roargravitydash',
  'roarblockcrush',
  'roarrhythmbeat',
  'roarlasercore',
  'roarroasterytycoon',
  'roarroguedeck',
  'roardungeonrpg',
  'roartacticsgrid',
  'roarmetroidrun',
  'roarcaromaster',
  'roarbaucuatet',
  'roarcuppinglab',
  'roarroastcurve',
  'roarwordsearch',
  'roaroanquan',
  'roarludo',
  'roardripdraw',
  'roarespressopipe',
  'roarothello',
  'roarsuika',
  'roarpenalty',
  'roarnutsort',
  'roardarts',
  'roarrhythmchef',
  'roarcyberbeat',
  'roarbasket',
  'roarsmash',
  'roarhex',
  'roargalaxy',
  'roardrift',
  'roargolf',
  'roarpiano',
  'roarbowling',
  'roarmaze',
  'roartienlen',
  'roarxiangqi',
  'roarsudoku',
  'roarmines',
  'roarairhockey',
  'roarstackjump',
  'roarbilliards',
  'roarangry',
  'roarsolitaire',
  'roarchessmaster',
  'roartetris',
  'roardragonrun',
  'roarmahjong',
  'roarmotor',
  'roarchess',
  'roarfish',
  'roartower',
  'roarzuma',
  'roarsurvivor',
  'roarhelix',
  'roarminer',
  'roararcher',
  'bubblepop',
  'brickbreaker',
  'flappyeagle',
  'slitherbean',
  'knifehit',
  'cutbean',
  'plinko',
  'clawmachine',
  'coffeejam',
  'scratchcard',
  'beattap',
  'wheel',
  'roar2048',
  'coffeeconnect',
  'roarfarm',
  'phindrip',
  'latteart',
  'roaster',
  'phinstack',
  'pinball',
  'beandash',
  'wordbrew',
  'mergecup',
  'tripletile',
  'layersort',
  'baristarush',
  'woodbolts',
  'blockblast',
  'cubeaway',
  'candysaga',
  'fruitninja',
  'shake',
  'fortune',
  'quiz',
  'memory',
  'harvest',
  'mystery',
];

export const PlayGamesPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, cart, apiFetch, refreshUser, refreshGameClaims, showToast, addToCart, setPendingVoucherCode, personalities, clearAuthSession } = useStore();
  const navigate = useNavigate();
  const { gameSlug } = useParams<{ gameSlug?: string }>();
  const [searchParams] = useSearchParams();
  const initialLocalHub = useMemo(() => loadLocalGameProgressHub(), []);
  const resolvedInitialGame =
    resolveGameKeyFromParam(gameSlug) ||
    resolveGameKeyFromParam(searchParams.get('game')) ||
    (initialLocalHub.lastPlayedGame && VALID_GAME_KEYS.includes(initialLocalHub.lastPlayedGame as GameKey)
      ? (initialLocalHub.lastPlayedGame as GameKey)
      : 'wheel');

  const [activeGame, setActiveGame] = useState<GameKey>(resolvedInitialGame);
  const [startedGameSession, setStartedGameSession] = useState<GameKey | null>(null);
  const [lastPlayedGame, setLastPlayedGame] = useState<string>(initialLocalHub.lastPlayedGame || '');

  const [copiedGameKey, setCopiedGameKey] = useState<GameKey | null>(null);
  const [activeCategory, setActiveCategory] = useState<GameCategoryKey>('all');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSound.muted);
  const [audioMode, setAudioMode] = useState<'game_theme' | 'dj'>('game_theme');
  const [themeMusicPlaying, setThemeMusicPlaying] = useState<boolean>(false);
  const [lofiOn, setLofiOn] = useState<boolean>(false);
  const [activeDjTrack, setActiveDjTrack] = useState<DjTrackId | null>(null);
  const [hifiBoostOn, setHifiBoostOn] = useState<boolean>(() => gameSound.hifiMode);
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => gameSound.hapticsEnabled);
  const [audioVolume, setAudioVolume] = useState<number>(() => Math.round(gameSound.masterVolume * 100));
  const [graphicsMode, setGraphicsMode] = useState<GraphicsQualityMode>('ultra');
  const [studioDeckOpen, setStudioDeckOpen] = useState<boolean>(false);
  const [gameResetNonce, setGameResetNonce] = useState<number>(0);
  const [gamePaused, setGamePausedState] = useState<boolean>(false);
  const [campaignRecord, setCampaignRecord] = useState<GameCampaignRecord>(() =>
    loadGameCampaign(resolvedInitialGame)
  );
  const [stageVictoryModal, setStageVictoryModal] = useState<CampaignEvaluationResult | null>(null);
  const [stageFireworksActive, setStageFireworksActive] = useState<boolean>(false);
  const lastCampaignEvalAtRef = useRef<number>(0);
  const [sessionPlaysToday, setSessionPlaysToday] = useState<number>(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const raw = JSON.parse(localStorage.getItem('roar_game_session_streak_v1') || '{}');
      return raw?.date === today ? Number(raw.plays || 0) : 0;
    } catch {
      return 0;
    }
  });
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const activeThemeSpec = useMemo(() => getGameThemeSpec(activeGame), [activeGame]);
  const currentCampaignTier = campaignRecord.tiers[campaignRecord.selectedDifficulty];
  const currentCampaignStage = Math.max(1, Math.min(10, currentCampaignTier?.selectedStage || 1));
  const currentStageMeta = useMemo(() => getStageMeta(currentCampaignStage), [currentCampaignStage]);
  const currentDiffMeta = useMemo(
    () => getDifficultyMeta(campaignRecord.selectedDifficulty),
    [campaignRecord.selectedDifficulty]
  );
  const isBossStage = currentStageMeta.isBoss;
  const anyMusicPlaying = themeMusicPlaying || lofiOn || Boolean(activeDjTrack);

  useEffect(() => {
    return subscribeGamePause((paused) => {
      setGamePausedState(paused);
    });
  }, []);

  useEffect(() => {
    resetGamePauseState();
    setStartedGameSession(null);
    setStageVictoryModal(null);
    setCampaignRecord(loadGameCampaign(activeGame));
    if (audioMode === 'game_theme' && themeMusicPlaying && !sfxMuted) {
      const nextRec = loadGameCampaign(activeGame);
      const diff = getDifficultyMeta(nextRec.selectedDifficulty);
      const st = getStageMeta(nextRec.tiers[nextRec.selectedDifficulty]?.selectedStage || 1);
      roarGameThemeMusic.startTheme(activeGame, {
        difficultyBoost: diff.bpmBoost,
        bossMode: st.isBoss,
      });
    }
  }, [activeGame]);

  useEffect(() => {
    if (themeMusicPlaying && audioMode === 'game_theme' && !sfxMuted) {
      roarGameThemeMusic.setIntensity({
        difficultyBoost: currentDiffMeta.bpmBoost,
        bossMode: isBossStage,
      });
    }
  }, [themeMusicPlaying, audioMode, sfxMuted, currentDiffMeta.bpmBoost, isBossStage]);

  useEffect(() => {
    if (startedGameSession !== activeGame) {
      resetGamePauseState();
    }
  }, [startedGameSession, activeGame]);
  const [arcadeMastery, setArcadeMastery] = useState<ArcadeMasteryState>(() =>
    loadArcadeMasteryState()
  );
  const [arcadeXpToast, setArcadeXpToast] = useState<string | null>(null);

  const handleClaimArcadeMission = useCallback(
    (missionId: DailyArcadeMission['id']) => {
      setArcadeMastery((prev) => {
        const res = claimDailyArcadeMission(prev, missionId);
        if (!res) return prev;
        const msg =
          lang === 'en'
            ? `Mission Complete! +${res.xpGained} Arcade XP`
            : `Hoàn thành nhiệm vụ! +${res.xpGained} XP Đấu Trường`;
        setArcadeXpToast(msg);
        showToast(msg);
        window.setTimeout(() => setArcadeXpToast((curr) => (curr === msg ? null : curr)), 4000);
        return res.nextState;
      });
    },
    [lang, showToast]
  );

  const [configs, setConfigs] = useState<GameConfigRecord[]>(DEFAULT_GAME_CONFIGS);
  const [rewards, setRewards] = useState<GameRewardRecord[]>(
    DEFAULT_GAME_REWARDS.map((r, idx) => ({ ...r, id: idx + 1 }))
  );
  const [remainingFreeToday, setRemainingFreeToday] = useState<Record<string, number>>({
    wheel: 1,
    roar2048: 2,
    coffeeconnect: 2,
    roarfarm: 2,
    phindrip: 2,
    latteart: 2,
    roaster: 2,
    phinstack: 2,
    pinball: 2,
    beandash: 2,
    wordbrew: 2,
    mergecup: 2,
    tripletile: 2,
    layersort: 2,
    baristarush: 2,
    woodbolts: 2,
    blockblast: 2,
    cubeaway: 2,
    candysaga: 2,
    fruitninja: 2,
    shake: 2,
    fortune: 1,
    quiz: 1,
    memory: 1,
    harvest: 2,
    mystery: 1,
    plinko: 2,
    clawmachine: 2,
    coffeejam: 2,
    scratchcard: 2,
    beattap: 2,
    bubblepop: 2,
    brickbreaker: 2,
    flappyeagle: 2,
    slitherbean: 2,
    knifehit: 2,
    cutbean: 2,
    roarzuma: 2,
    roarsurvivor: 2,
    roarhelix: 2,
    roarminer: 2,
    roararcher: 2,
    roarmahjong: 2,
    roarmotor: 2,
    roarchess: 2,
    roarfish: 2,
    roartower: 2,
    roarbilliards: 2,
    roarangry: 2,
    roarsolitaire: 2,
    roarchessmaster: 2,
    roartetris: 2,
    roardragonrun: 2,
    roartienlen: 2,
    roarxiangqi: 2,
    roarsudoku: 2,
    roarmines: 2,
    roarairhockey: 2,
    roarstackjump: 2,
    roardrift: 2,
    roargolf: 2,
    roarpiano: 2,
    roarbowling: 2,
    roarmaze: 2,
    roarbasket: 2,
    roarcyberbeat: 2,
    roarsmash: 2,
    roarhex: 2,
    roargalaxy: 2,
    roarsuika: 2,
    roarpenalty: 2,
    roarnutsort: 2,
    roardarts: 2,
    roarrhythmchef: 2,
    roaroanquan: 2,
    roarludo: 2,
    roardripdraw: 2,
    roarespressopipe: 2,
    roarothello: 2,
    roarcaromaster: 2,
    roarbaucuatet: 2,
    roarcuppinglab: 2,
    roarroastcurve: 2,
    roarwordsearch: 2,
    roarroasterytycoon: 2,
    roarroguedeck: 2,
    roardungeonrpg: 2,
    roartacticsgrid: 2,
    roarmetroidrun: 2,
    roarcybervolley: 2,
    roarholeio: 2,
    roargravitydash: 2,
    roarblockcrush: 2,
    roarrhythmbeat: 2,
    roarlasercore: 2,
    roarblackjack: 3,
    roarnonogram: 3,
    roarpinpoint: 3,
    roarflipcard: 3,
    roarmole: 3,
    roarvault: 3,
    roardomino: 3,
    roarcheckers: 3,
    roarconnect4: 3,
    roarsimon: 3,
    roartyping: 3,
    roarmancala: 3,
    roarsliding15: 3,
    roarkingdom: 3,
    roarscale: 3,
    roartrivia: 3,
    roarbattleship: 3,
    roarwordle: 3,
    roaryatzy: 3,
    roarstroop: 3,
    roarkakuro: 3,
    roardashserve: 3,
    roarbrewdef: 3,
    roarcafejump: 3,
    roarespressoshot: 3,
    roarmusicbeat: 3,
    roarflipsaga: 3,
    roarsprintcup: 3,
    roarfrogger: 3,
    roarinvaders: 3,
    roarsnakegrid: 3,
    roarbreakmatch: 3,
    roartapbrew: 3,
    roarlattepour: 3,
    roarfloodfill: 3,
    roarmatchpair: 3,
    roarwarcard: 3,
    roardecoder: 3,
  });
  const [gameProgressMap, setGameProgressMap] = useState<
    Record<string, SavedGameProgressEntry>
  >(() => initialLocalHub.progressByGame || {});
  const [myClaims, setMyClaims] = useState<GameRewardClaimRecord[]>([]);
  const [recentWinners, setRecentWinners] = useState<RecentWinner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [gameSearch, setGameSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState<string>('');
  const [shareCopied, setShareCopied] = useState(false);
  const [shareBonusToday, setShareBonusToday] = useState<number>(0);
  const [sharingBonus, setSharingBonus] = useState(false);
  const [duelComposerOpen, setDuelComposerOpen] = useState(false);
  const [duelDismissed, setDuelDismissed] = useState(false);
  const [armoryState, setArmoryState] = useState<ArmoryState>(() => loadArmoryState());
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [armoryCloudSynced, setArmoryCloudSynced] = useState(false);

  const [bookmarkedGameKeys, setBookmarkedGameKeys] = useState<string[]>([]);
  const [bookmarkSaving, setBookmarkSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setBookmarkedGameKeys([]);
      return;
    }
    apiFetch('/api/account/saved-games')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.games && Array.isArray(d.games)) {
          setBookmarkedGameKeys(
            d.games.filter((g: any) => Boolean(g.is_bookmarked)).map((g: any) => String(g.game_key))
          );
        }
      })
      .catch(() => {});
  }, [user?.id, apiFetch]);

  useEffect(() => {
    if (!user || startedGameSession !== activeGame) return;
    const cfg = configs.find((c) => c.game_key === activeGame);
    const prog = gameProgressMap[activeGame];
    apiFetch('/api/account/saved-games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameKey: activeGame,
        gameTitle: cfg?.title_vi || activeGame,
        currentLevel: prog?.current_level || 1,
        maxLevel: prog?.max_level || 1,
        highScore: prog?.best_score || 0,
        resumePath: `/play/${GAME_URL_SLUGS[activeGame] || ''}?game=${encodeURIComponent(activeGame)}`,
      }),
    }).catch(() => {});
  }, [user?.id, startedGameSession, activeGame]);

  const handleToggleBookmarkGame = useCallback(async () => {
    if (!user) {
      showToast(
        t(
          'Vui lòng đăng nhập tài khoản thành viên để lưu game vào hồ sơ chơi tiếp!',
          'Please sign in to save games to your member account!'
        )
      );
      navigate(localePath('/account'));
      return;
    }
    const isBookmarked = bookmarkedGameKeys.includes(activeGame);
    const cfg = configs.find((c) => c.game_key === activeGame);
    const prog = gameProgressMap[activeGame];
    setBookmarkSaving(true);
    try {
      const res = await apiFetch('/api/account/saved-games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameKey: activeGame,
          gameTitle: cfg?.title_vi || activeGame,
          currentLevel: prog?.current_level || 1,
          maxLevel: prog?.max_level || 1,
          highScore: prog?.best_score || 0,
          resumePath: `/play/${GAME_URL_SLUGS[activeGame] || ''}?game=${encodeURIComponent(activeGame)}`,
          isBookmarked: !isBookmarked,
        }),
      });
      if (res.ok) {
        setBookmarkedGameKeys((prev) =>
          !isBookmarked ? (prev.includes(activeGame) ? prev : [...prev, activeGame]) : prev.filter((k) => k !== activeGame)
        );
        gameSound.tick();
        showToast(
          !isBookmarked
            ? t(
                `Đã lưu "${cfg?.title_vi || activeGame}" vào Tài khoản để tìm kiếm & chơi tiếp nhanh!`,
                `Saved "${cfg?.title_en || activeGame}" to your Account for quick resume!`
              )
            : t('Đã bỏ ghim game khỏi danh sách yêu thích.', 'Removed game bookmark.')
        );
      }
    } catch {
      showToast(t('Không thể lưu game lúc này.', 'Unable to save game right now.'));
    } finally {
      setBookmarkSaving(false);
    }
  }, [user, bookmarkedGameKeys, activeGame, configs, gameProgressMap, apiFetch, showToast, t, navigate, localePath]);

  const updateArmoryState = useCallback((updater: (prev: ArmoryState) => ArmoryState) => {
    setArmoryState((prev) => {
      const next = updater(prev);
      saveArmoryState(next);
      void syncCloudArmoryState(next).then((ok) => {
        if (ok) setArmoryCloudSynced(true);
      });
      return next;
    });
  }, []);

  const armoryBuffs = useMemo(() => computeArmoryBuffs(armoryState), [armoryState]);

  const incomingDuel = useMemo<IncomingDuel | null>(() => {
    if (duelDismissed) return null;
    if (searchParams.get('duel') !== '1') return null;
    const challenger = (searchParams.get('challenger') || 'ROAR Player').slice(0, 28);
    const targetScore = Math.max(100, Number(searchParams.get('target') || 1000) || 1000);
    const duelId = searchParams.get('did') || `${activeGame}-${targetScore}`;
    return {
      challenger,
      targetScore,
      gameKey: activeGame,
      duelId,
    };
  }, [searchParams, activeGame, duelDismissed]);

  const [resultModal, setResultModal] = useState<{
    isDemo: boolean;
    reward: GameRewardRecord;
    claimCode?: string;
    gameKey?: GameKey;
    score?: number;
  } | null>(null);

  const loadGamesData = useCallback(async () => {
    try {
      const res = await apiFetch('/api/games');
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.configs) && d.configs.length > 0) {
          const apiByKey = new Map<string, GameConfigRecord>(
            d.configs.map((c: GameConfigRecord) => [c.game_key, c])
          );
          const mergedConfigs = DEFAULT_GAME_CONFIGS.map(
            (def) => apiByKey.get(def.game_key) || def
          );
          for (const c of d.configs as GameConfigRecord[]) {
            if (!mergedConfigs.some((x) => x.game_key === c.game_key)) {
              mergedConfigs.push(c);
            }
          }
          setConfigs(mergedConfigs);
        }
        if (Array.isArray(d.rewards) && d.rewards.length > 0) {
          let mergedRewards: GameRewardRecord[] = [...(d.rewards as GameRewardRecord[])];
          let maxId = mergedRewards.reduce((m, r) => Math.max(m, Number(r.id || 0)), 0);
          for (const defCfg of DEFAULT_GAME_CONFIGS) {
            const key = defCfg.game_key;
            const existingForKey = mergedRewards.filter((r) => r.game_key === key && r.active);
            const defaultsForKey = DEFAULT_GAME_REWARDS.filter((r) => r.game_key === key);
            if (existingForKey.length === 0 || isLegacyBoilerplateRewardSet(existingForKey)) {
              if (existingForKey.length > 0) {
                mergedRewards = mergedRewards.filter((r) => r.game_key !== key);
              }
              for (const rw of defaultsForKey) {
                maxId += 1;
                mergedRewards.push({ ...rw, id: maxId });
              }
            } else if (existingForKey.length < defaultsForKey.length) {
              const existingSlots = new Set(existingForKey.map((r) => Number(r.slot_order || 0)));
              for (const rw of defaultsForKey) {
                if (!existingSlots.has(Number(rw.slot_order || 0))) {
                  maxId += 1;
                  mergedRewards.push({ ...rw, id: maxId });
                }
              }
            }
          }
          setRewards(mergedRewards);
        }
        if (d.remainingFreeToday) setRemainingFreeToday(d.remainingFreeToday);
        if (typeof d.shareBonusToday === 'number') setShareBonusToday(d.shareBonusToday);
        if (Array.isArray(d.myClaims)) setMyClaims(d.myClaims);
        if (Array.isArray(d.recentWinners)) setRecentWinners(d.recentWinners);
      }
    } catch {
      // ignore fallback already loaded
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  const handleShareUnlockPlay = useCallback(async () => {
    const shareUrl = buildCanonicalShareUrl(localePath(`/play/${GAME_URL_SLUGS[activeGame]}`));
    const cfg = configs.find((c) => c.game_key === activeGame);
    const title = cfg ? (lang === 'en' ? cfg.title_en : cfg.title_vi) : 'ROAR Play & Win';
    const text =
      lang === 'en'
        ? `Join me playing ${title} at ROAR COFFEE® to win free specialty coffee & vouchers!`
        : `Chơi ngay ${title} tại ROAR COFFEE® nhận cà phê đặc sản & voucher miễn phí!`;

    if (canUseNativeShare()) {
      try {
        await navigator.share({ title: `ROAR COFFEE® — ${title}`, text, url: shareUrl });
      } catch {
        await copyShareText(`${text} ${shareUrl}`);
      }
    } else {
      await copyShareText(`${text} ${shareUrl}`);
    }

    if (!user) {
      showToast(
        t(
          'Đã sao chép link game! Đăng nhập ROAR CLUB để nhận ngay +1 lượt chơi miễn phí.',
          'Game link copied! Sign in to unlock +1 free play immediately.'
        )
      );
      return;
    }

    if (shareBonusToday >= 2) {
      showToast(
        t(
          'Đã sao chép link chia sẻ! Bạn đã nhận đủ tối đa +2 lượt thưởng hôm nay.',
          'Link copied! You already unlocked the max +2 share plays today.'
        )
      );
      return;
    }

    setSharingBonus(true);
    try {
      const res = await apiFetch('/api/games/share-bonus', {
        method: 'POST',
        body: JSON.stringify({ game_key: activeGame, channel: 'share_unlock' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        if (typeof data.shareBonusToday === 'number') {
          setShareBonusToday(data.shareBonusToday);
        } else {
          setShareBonusToday((prev) => Math.min(2, prev + 1));
        }
        showToast(
          t(
            `🎉 Đã mở khóa ngay +1 lượt chơi miễn phí trên toàn bộ ${TOTAL_GAMES_COUNT} trò chơi!`,
            `🎉 Unlocked +1 free play across all ${TOTAL_GAMES_COUNT} games!`
          )
        );
        void loadGamesData();
        void refreshUser();
      } else {
        showToast(
          data.error ||
            t(
              'Đã sao chép link chia sẻ!',
              'Game link copied!'
            )
        );
      }
    } catch {
      showToast(t('Đã sao chép link chia sẻ!', 'Game link copied!'));
    } finally {
      setSharingBonus(false);
    }
  }, [activeGame, apiFetch, configs, lang, loadGamesData, localePath, refreshUser, shareBonusToday, showToast, t, user]);

  useEffect(() => {
    loadGamesData();

    // Always hydrate & merge saved progress across localStorage, Firestore Cloud, and API
    const hydrateProgress = async () => {
      const localHub = loadLocalGameProgressHub();
      let mergedMap = { ...localHub.progressByGame };
      let resolvedLast = localHub.lastPlayedGame;

      const cloudHub = await loadCloudGameProgressHub().catch(() => null);
      if (cloudHub) {
        mergedMap = mergeGameProgressMaps(mergedMap, cloudHub.progressByGame);
        if (!resolvedLast && cloudHub.lastPlayedGame) resolvedLast = cloudHub.lastPlayedGame;
      }

      if (user) {
        try {
          const r = await apiFetch('/api/games/progress');
          const d = r.ok ? await r.json().catch(() => null) : null;
          const apiMap = d?.progressByGame || d?.progress;
          if (apiMap && typeof apiMap === 'object') {
            mergedMap = mergeGameProgressMaps(mergedMap, apiMap);
          }
        } catch {
          // ignore
        }
      }

      const nextHub = { lastPlayedGame: resolvedLast, progressByGame: mergedMap };
      saveLocalGameProgressHub(nextHub);
      setGameProgressMap(mergedMap);
      if (resolvedLast) setLastPlayedGame(resolvedLast);
    };

    const hydrateArmoryCloud = async () => {
      const cloudArmory = await loadCloudArmoryState().catch(() => null);
      if (cloudArmory) {
        setArmoryState((prev) => {
          const merged = mergeArmoryCloudState(prev, cloudArmory);
          saveArmoryState(merged);
          return merged;
        });
        setArmoryCloudSynced(true);
      } else {
        const synced = await syncCloudArmoryState(loadArmoryState()).catch(() => false);
        if (synced) setArmoryCloudSynced(true);
      }
    };

    void hydrateProgress();
    void hydrateArmoryCloud();
    const unsubFb = subscribeFirebaseAuth((fbUser) => {
      if (fbUser) {
        void hydrateProgress();
        void hydrateArmoryCloud();
      } else {
        setArmoryCloudSynced(false);
      }
    });
    return () => unsubFb();
  }, [loadGamesData, user?.id, apiFetch]);

  const handleSaveGameProgress = useCallback(
    async (
      gameKey: GameKey,
      payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }
    ) => {
      const now = Date.now();
      let didChange = false;
      setLastPlayedGame((prev) => (prev === gameKey ? prev : gameKey));
      setGameProgressMap((prev) => {
        const existing = prev[gameKey];
        const nextCurrent = Math.max(1, payload.currentLevel);
        const nextMax = Math.max(1, existing?.max_level || 1, payload.maxLevel, payload.currentLevel);
        const nextBest = Math.max(0, existing?.best_score || 0, payload.bestScore);
        const nextPlays = Math.max(0, existing?.plays_count || 0) + (payload.incrementPlay ? 1 : 0);

        if (
          existing &&
          !payload.incrementPlay &&
          existing.current_level === nextCurrent &&
          existing.max_level === nextMax &&
          existing.best_score === nextBest
        ) {
          return prev;
        }

        didChange = true;
        const nextEntry: SavedGameProgressEntry = {
          current_level: nextCurrent,
          max_level: nextMax,
          best_score: nextBest,
          plays_count: nextPlays,
          last_played_at: now,
        };
        const nextMap = { ...prev, [gameKey]: nextEntry };
        const nextHub = { lastPlayedGame: gameKey, progressByGame: nextMap };
        saveLocalGameProgressHub(nextHub);
        syncCloudGameProgressHub(nextHub).catch(() => {});
        return nextMap;
      });
      if (payload.incrementPlay) {
        const earnedCoins = Math.round(
          (85 + Math.min(240, Math.floor(Math.max(0, payload.bestScore || 0) / 25))) * armoryBuffs.coinMultiplier
        );
        setSessionPlaysToday((prevCount) => {
          const nextCount = prevCount + 1;
          try {
            localStorage.setItem(
              'roar_game_session_streak_v1',
              JSON.stringify({ date: new Date().toISOString().slice(0, 10), plays: nextCount })
            );
          } catch {
            // ignore storage
          }
          if (nextCount > 0 && nextCount % 3 === 0) {
            gameSound.comboStreakChime(Math.min(6, Math.floor(nextCount / 3)));
            updateArmoryState((prev) => ({ ...prev, roarCoins: prev.roarCoins + 50 }));
            showToast(
              lang === 'en'
                ? `Milestone ${nextCount} plays today! Bonus +50 ROAR Coins!`
                : `Đạt mốc ${nextCount} lượt chơi hôm nay! Thưởng nóng +50 Tiền ROAR!`
            );
          }
          return nextCount;
        });
        updateArmoryState((prev) => ({
          ...prev,
          roarCoins: prev.roarCoins + earnedCoins,
          guestPoints: user ? prev.guestPoints : prev.guestPoints + 10,
        }));
        const nowEval = Date.now();
        if (gameKey === activeGame && nowEval - lastCampaignEvalAtRef.current > 1800) {
          lastCampaignEvalAtRef.current = nowEval;
          const { record: updatedRec, result: evalRes } = evaluateCampaignRun({
            gameKey,
            difficulty: campaignRecord.selectedDifficulty,
            stage: currentCampaignStage,
            rawScore: Math.max(0, payload.bestScore || 0),
          });
          setCampaignRecord(updatedRec);
          if (evalRes.cleared) {
            updateArmoryState((prev) => ({
              ...prev,
              roarCoins: prev.roarCoins + evalRes.bonusCoins,
            }));
            gameSound.victoryFanfare();
            gameSound.emitVfx(
              'victory',
              1.45,
              '#FDE047',
              evalRes.stageMeta.isBoss ? 'BOSS CLEAR!' : `VÒNG ${evalRes.stage} CLEAR!`
            );
            setStageFireworksActive(true);
            window.setTimeout(() => setStageFireworksActive(false), 3200);
            setStageVictoryModal(evalRes);
          }
        }
      }
      if (!didChange && !payload.incrementPlay) return;
      try {
        await apiFetch('/api/games/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gameKey, ...payload }),
        });
      } catch {
        // ignore network hiccup; localStorage & Firestore already synced
      }
    },
    [
      activeGame,
      apiFetch,
      armoryBuffs.coinMultiplier,
      campaignRecord.selectedDifficulty,
      currentCampaignStage,
      lang,
      showToast,
      updateArmoryState,
      user,
    ]
  );

  const activeArenaCode = useMemo(
    () => (searchParams.get('arena') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12),
    [searchParams]
  );

  const saveProgressHandlers = useMemo(() => {
    const map = {} as Record<GameKey, (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void>;
    for (const k of VALID_GAME_KEYS) {
      map[k] = (payload) => {
        void handleSaveGameProgress(k, payload);
        if (payload.incrementPlay || Number(payload.bestScore || 0) > 0) {
          setArcadeMastery((prev) => {
            const res = recordArcadeMatchResult(prev, k, Number(payload.bestScore || 0));
            const msg = res.leveledUp
              ? lang === 'en'
                ? `LEVEL UP! +${res.xpGained} XP`
                : `THĂNG CẤP ĐẤU TRƯỜNG! +${res.xpGained} XP`
              : `+${res.xpGained} XP`;
            setArcadeXpToast(msg);
            window.setTimeout(() => setArcadeXpToast((curr) => (curr === msg ? null : curr)), 3800);
            return res.nextState;
          });
        }
        if (activeArenaCode && Number(payload.bestScore || 0) > 0) {
          const nickname = user?.fullName?.trim() || 'Khách ROAR';
          void apiFetch(`/api/cafe-arena/rooms/${encodeURIComponent(activeArenaCode)}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              playerName: nickname,
              score: Math.round(Number(payload.bestScore || 0)),
            }),
          }).catch(() => {});
        }
      };
    }
    return map;
  }, [handleSaveGameProgress, activeArenaCode, user, apiFetch, lang]);

  useEffect(() => {
    fetchProductsWithFallback().then((list) => setProducts(list || [])).catch(() => {});
  }, []);

  const gameMetaList: Array<{
    key: GameKey;
    category: Exclude<GameCategoryKey, 'all'>;
    icon: React.ReactNode;
    shortVi: string;
    shortEn: string;
    tagVi: string;
    tagEn: string;
    isNew?: boolean;
  }> = [
    { key: 'roarfrogger', category: GAME_CATEGORY_MAP.roarfrogger, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Hạt Qua Phố · 5 Màn', shortEn: 'ROAR Highland Crossing', tagVi: 'Nhảy vượt phố xe cộ & lướt khúc gỗ qua sông giao cà phê nóng vào các quán ROAR qua 5 màn tăng tốc', tagEn: 'Hop past highland traffic & ride river logs to deliver hot coffee across 5 escalating stages', isNew: true },
    { key: 'roarinvaders', category: GAME_CATEGORY_MAP.roarinvaders, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Đại Chiến Sâu Hạt · 5 Đợt', shortEn: 'ROAR Roast Invaders', tagVi: 'Điều khiển pháo Espresso dưới 3 khiên Phin bắn hạ 5 đợt côn trùng & nhặt tia 3 nòng bảo vệ kho rang', tagEn: 'Pilot the Espresso Cannon beneath 3 Phin shields blasting 5 waves of borers & catching Triple-Beams', isNew: true },
    { key: 'roarsnakegrid', category: GAME_CATEGORY_MAP.roarsnakegrid, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Rắn Hạt Cổ Điển · 5 Bản Đồ', shortEn: 'ROAR Classic Espresso Snake', tagVi: 'Rắn săn hạt cổ điển qua 5 bản đồ đá Bazan: ăn quả chín đỏ, Sao Vàng +80đ & Đá Lạnh làm chậm tốc độ', tagEn: 'Classic grid Espresso Snake across 5 basalt-walled maps with cherries, +80 Gold Stars & Ice Slow-Mo', isNew: true },
    { key: 'roarbreakmatch', category: GAME_CATEGORY_MAP.roarbreakmatch, icon: <Trophy className="w-4 h-4" />, shortVi: 'ROAR Bóng Bàn Cao Nguyên · 1v1', shortEn: 'ROAR Highland Ping-Pong', tagVi: 'Đấu bóng bàn 1v1 chạm 5 điểm với 5 cao thủ ROAR: đánh rìa tạo xoáy & kích hoạt Bóng Lửa rally 5+ nhịp', tagEn: '1v1 table tennis first-to-5 duels vs 5 ROAR Masters with edge spin shots & Fireball rallies', isNew: true },
    { key: 'roartapbrew', category: GAME_CATEGORY_MAP.roartapbrew, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Nén Cà Phê 15kg · Tamp Pro', shortEn: 'ROAR Barista Tamp Pro', tagVi: 'Mô phỏng tay nén Barista 60fps: nhấn giữ & thả đúng vùng lực chuẩn từng 0.1kg tạo lớp Tiger Crema x2 điểm', tagEn: '60fps tactile Barista portafilter tamping: hold & release inside the golden force zone across 5 shifts', isNew: true },
    { key: 'roarlattepour', category: GAME_CATEGORY_MAP.roarlattepour, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Xếp Tầng Bánh & Trà · 5 Ca', shortEn: 'ROAR Café Tray Catcher', tagVi: 'Di chuyển khay Barista hứng Espresso, Croissant, Matcha & Cúp Vàng xếp thành tháp cao giữ thăng bằng', tagEn: 'Steer your Barista tray catching Espresso, Croissants, Matcha & Gold Cups into a swaying tower', isNew: true },
    { key: 'roarfloodfill', category: GAME_CATEGORY_MAP.roarfloodfill, icon: <Droplets className="w-4 h-4" />, shortVi: 'ROAR Lan Tỏa Hương Vị · 10×10', shortEn: 'ROAR Aroma Flood 10×10', tagVi: 'Chiến thuật phủ màu Flood-It với 6 nốt hương cà phê từ 7×7 tới 10×10 Master trong số lượt giới hạn', tagEn: 'Strategic Flood-It puzzle with 6 coffee notes scaling from 7×7 to 10×10 Master within tight move limits', isNew: true },
    { key: 'roarmatchpair', category: GAME_CATEGORY_MAP.roarmatchpair, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'ROAR Xếp Tủ Cà Phê · Shelf Sort', shortEn: 'ROAR Café Shelf Sort', tagVi: 'Sắp xếp hạt Robusta, Phin, Matcha, Bánh & Cacao giữa các kệ gỗ — gom 3 món giống nhau trên 1 kệ ăn Combo', tagEn: 'Sort coffee bags, Phins, matcha & pastries across wooden shelves — align 3 identical goods per shelf', isNew: true },
    { key: 'roarwarcard', category: GAME_CATEGORY_MAP.roarwarcard, icon: <Shield className="w-4 h-4" />, shortVi: 'ROAR Đại Chiến Linh Vật · 8 Thẻ', shortEn: 'ROAR Mascot Card Clash', tagVi: 'Đấu bài chiến thuật 8 Linh Vật ROAR khắc hệ Lửa Rang > Hương Hoa > Crema (+3 sức mạnh) hạ 5 cao thủ', tagEn: 'Tactical 8-Mascot element card duels (Roast > Bloom > Crema +3 PWR) across 5 rival roaster battles', isNew: true },
    { key: 'roardecoder', category: GAME_CATEGORY_MAP.roardecoder, icon: <Brain className="w-4 h-4" />, shortVi: 'ROAR Giải Mã Nốt Hương · 5 Tầng', shortEn: 'ROAR Coffee Anagram Blitz', tagVi: 'Chạm ghép chữ cái vàng giải mã 20 từ khóa cà phê đặc sản & Tây Nguyên kèm gợi ý Barista & mở chữ', tagEn: 'Tap scrambled golden letter tiles with Barista clues to decode 20 specialty coffee terms across 5 tiers', isNew: true },
    { key: 'roarbrewdef', category: GAME_CATEGORY_MAP.roarbrewdef, icon: <Shield className="w-4 h-4" />, shortVi: 'ROAR Thủ Thành Cao Nguyên · 5 Vòng', shortEn: 'ROAR Highland Brew Defense', tagVi: 'Xây 3 loại Tháp Phin · Sữa Đá · Laser Espresso chặn 5 đợt sâu bọ & Boss bảo vệ xưởng rang', tagEn: 'Build Phin, Iced Slow & Espresso Laser towers across 5 escalating waves & Boss battles', isNew: true },
    { key: 'roarcafejump', category: GAME_CATEGORY_MAP.roarcafejump, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Hạt Nhảy Tầng Mây · 5 Tầng', shortEn: 'ROAR Highland Sky Jump', tagVi: 'Bật nhảy 60fps vượt 5 tầng mây Cao Nguyên cùng đệm lò xo, Jet Espresso tăng tốc & Combo Vàng', tagEn: '60fps vertical climber through 5 highland sky zones with Espresso Jetpacks & spring pads', isNew: true },
    { key: 'roarespressoshot', category: GAME_CATEGORY_MAP.roarespressoshot, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Pháo Đạn Espresso · Ricochet', shortEn: 'ROAR Espresso Ricochet', tagVi: 'Ngắm góc nảy đạn vật lý qua 5 màn tường thép phá hết Cốc Bạc & Sao Vàng kích hoạt Fever x2', tagEn: 'Physics bank-shot cannon across 5 steel-bumper stages shattering targets & Gold Stars', isNew: true },
    { key: 'roarmusicbeat', category: GAME_CATEGORY_MAP.roarmusicbeat, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR DJ Nhịp Điệu Rang · 5 Sàn', shortEn: 'ROAR DJ Beat Rush', tagVi: 'Gõ 4 làn nhạc (D/F/J/K hoặc chạm) khớp 5 bản DJ Funk, Samba, Future Bass & Dragon Trance 150 BPM', tagEn: '4-lane DJ rhythm rush synced to 5 upbeat Funk, Samba, Future Bass & Dragon Trance tracks', isNew: true },
    { key: 'roarflipsaga', category: GAME_CATEGORY_MAP.roarflipsaga, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Nổ Chuỗi Hạt Vàng · 6×6', shortEn: 'ROAR Golden Bean Chain Pop', tagVi: 'Chạm nâng cấp hạt Lv.3 phát nổ 4 hướng kích hoạt chuỗi Combo dây chuyền & FEVER x2 qua 5 màn', tagEn: 'Tap pods to burst Lv.3 coffee beans 4-way triggering explosive chain-reaction combos across 5 stages', isNew: true },
    { key: 'roarsprintcup', category: GAME_CATEGORY_MAP.roarsprintcup, icon: <Trophy className="w-4 h-4" />, shortVi: 'ROAR Shipper Siêu Tốc · 5 Chặng', shortEn: 'ROAR Barista Sprint', tagVi: 'Lạng lách 3 làn giao cà phê nóng từ Đà Lạt tới Cao Tốc Sài Gòn: ăn Khiên & Nitro x2 húc bay vật cản', tagEn: '3-lane high-speed coffee courier runner through 5 districts with Shields & obstacle-smashing Nitro', isNew: true },
    { key: 'roarbattleship', category: GAME_CATEGORY_MAP.roarbattleship, icon: <Anchor className="w-4 h-4" />, shortVi: 'ROAR Hải Chiến Cà Phê · 7×7', shortEn: 'ROAR Coffee Fleet 7×7', tagVi: 'Truy tìm & đánh chìm 4 chiến hạm hạt rang trong 26 phát pháo kèm 2 lần quét Radar 3×3 chiến thuật', tagEn: 'Hunt & sink 4 hidden coffee cargo ships on a 7×7 grid within 26 shots using 3×3 Sonar scans', isNew: true },
    { key: 'roarwordle', category: GAME_CATEGORY_MAP.roarwordle, icon: <Type className="w-4 h-4" />, shortVi: 'ROAR Đoán Từ Cà Phê · Wordle', shortEn: 'ROAR Coffee Wordle', tagVi: 'Giải mã từ khóa cà phê 5 chữ cái trong 6 lượt đoán kèm gợi ý tiếng Việt & bàn phím trực quan', tagEn: 'Crack the 5-letter specialty coffee word within 6 tries with Barista tasting clues', isNew: true },
    { key: 'roaryatzy', category: GAME_CATEGORY_MAP.roaryatzy, icon: <Dices className="w-4 h-4" />, shortVi: 'ROAR Xúc Xắc Hạt Rang · Yatzy', shortEn: 'ROAR Coffee Yatzy', tagVi: 'Tung 5 viên xúc xắc vàng, khóa giữ chiến thuật săn Cù Lũ, Sảnh Lớn & Ngũ Quý ROAR 50 điểm', tagEn: 'Roll 5 golden dice with hold locks to score Full House, Large Straight & 50-pt ROAR Yatzy', isNew: true },
    { key: 'roarstroop', category: GAME_CATEGORY_MAP.roarstroop, icon: <Brain className="w-4 h-4" />, shortVi: 'ROAR Bẫy Sắc Màu · Stroop 45s', shortEn: 'ROAR Aroma Stroop 45s', tagVi: 'Phản xạ não bộ 45 giây phân biệt Màu Mực vs Ý Nghĩa Từ ngữ đảo luật liên tục, nhân Combo ×4', tagEn: '45-second Stroop reflex challenge switching between Ink Color & Word Meaning with ×4 combos', isNew: true },
    { key: 'roarkakuro', category: GAME_CATEGORY_MAP.roarkakuro, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Ma Trận Pha Chế · Sum 4×4', shortEn: 'ROAR Brew Sum 4×4', tagVi: 'Điền số gram (1–9) khớp chính xác tổng mọi hàng & cột qua 3 màn cân công thức đầy thử thách', tagEn: 'Fill missing coffee gram weights (1–9) to match every row & column target across 3 stages', isNew: true },
    { key: 'roardashserve', category: GAME_CATEGORY_MAP.roardashserve, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Dây Chuyền Rang Xay · 50s', shortEn: 'ROAR Bean Conveyor 50s', tagVi: 'Arcade 60fps điều khiển 3 cửa gạt khí nén (A/S/D) thu hạt Arabica & Hạt Vàng, loại đá lỗi trong 50 giây', tagEn: '60fps 3-lane conveyor sorter: flip gates (A/S/D) to collect golden beans & eject defect stones', isNew: true },
    { key: 'roarmancala', category: GAME_CATEGORY_MAP.roarmancala, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Gieo Hạt Cao Nguyên · Mancala', shortEn: 'ROAR Coffee Mancala', tagVi: 'Đấu trí gieo 48 hạt cà phê rang 1v1 vs Barista AI: rơi đúng Khay ROAR đi thêm lượt, rơi hũ trống bắt trọn hạt đối diện', tagEn: 'Classic 48-bean Coffee Mancala vs Barista AI with bonus store turns & opposite-pit captures', isNew: true },
    { key: 'roarsliding15', category: GAME_CATEGORY_MAP.roarsliding15, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Xếp Hình Hạt Rang · 15-Tile', shortEn: 'ROAR Sliding Roast 15', tagVi: 'Xếp trượt 3×3 & 4×4 khôi phục dải màu hạt rang từ Hạt Xanh tới Crema Vàng, trượt cả hàng & phím mũi tên', tagEn: '3×3 & 4×4 solvable sliding roast puzzle with multi-tile slide, arrow/WASD keys & smart hints', isNew: true },
    { key: 'roarkingdom', category: GAME_CATEGORY_MAP.roarkingdom, icon: <Crown className="w-4 h-4" />, shortVi: 'ROAR Vua Rang Cà Phê · Reign', shortEn: 'ROAR Roastery Reign', tagVi: 'Điều hành xưởng rang qua 12 tình huống cân não — giữ cân bằng 4 trụ cột Chất Lượng · Khách Quen · Ngân Quỹ · Nông Trại', tagEn: '12-season roastery decision simulator balancing Quality, Community, Treasury & Highland Farms', isNew: true },
    { key: 'roarscale', category: GAME_CATEGORY_MAP.roarscale, icon: <Droplets className="w-4 h-4" />, shortVi: 'ROAR Cân V60 Chuẩn Vị · Pour-Over', shortEn: 'ROAR V60 Pour-Over Scale', tagVi: 'Nhấn giữ rót nước 93°C bằng ấm cổ ngỗng trên cân V60 qua 6 công thức chuẩn gram theo quán tính dòng chảy', tagEn: 'Hold-to-pour gooseneck V60 precision game with realistic drip inertia across 6 specialty recipes', isNew: true },
    { key: 'roartrivia', category: GAME_CATEGORY_MAP.roartrivia, icon: <Award className="w-4 h-4" />, shortVi: 'ROAR Đấu Trường Q-Grader · Trivia', shortEn: 'ROAR Q-Grader Trivia', tagVi: '8 câu hỏi tốc độ 15 giây về đặc sản Tây Nguyên & pha chế chuẩn SCA, kèm 50:50, +8s & giải thích vị giác tức thì', tagEn: '8 rapid-fire 15s specialty coffee questions with 50:50, +8s lifelines & instant tasting facts', isNew: true },
    { key: 'roardomino', category: GAME_CATEGORY_MAP.roardomino, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'ROAR Cờ Đô-mi-nô Cà Phê', shortEn: 'ROAR Coffee Dominoes', tagVi: 'Đấu 28 quân Đô-mi-nô hạt rang 1v1 vs Barista AI: ghép khớp 2 đầu bàn, rút kho hạt & về nhất mở quà ROAR', tagEn: 'Classic 28-tile roasted-bean Dominoes duel vs Barista AI with boneyard draws & instant win rewards', isNew: true },
    { key: 'roarcheckers', category: GAME_CATEGORY_MAP.roarcheckers, icon: <Crown className="w-4 h-4" />, shortVi: 'ROAR Cờ Đam Cao Nguyên · 8×8', shortEn: 'ROAR Highland Checkers', tagVi: 'Cờ Đam chiến thuật 8×8 chuẩn luật ăn liên hoàn, bắt buộc nhảy bắt quân & phong Vua Hạt Vàng 4 hướng', tagEn: '8×8 tactical Checkers vs AI featuring mandatory captures, multi-jump chains & Golden King crowns', isNew: true },
    { key: 'roarconnect4', category: GAME_CATEGORY_MAP.roarconnect4, icon: <CircleDot className="w-4 h-4" />, shortVi: 'ROAR Nối 4 Hạt Vàng · Connect 4', shortEn: 'ROAR Golden Connect Four', tagVi: 'Thả hạt vào lưới 7×6 nối 4 hạt vàng thẳng hàng ngang/dọc/chéo trước AI Minimax chặn nước cực thông minh', tagEn: '7×6 vertical drop Connect 4 duel against 2-ply tactical AI — align 4 golden beans first', isNew: true },
    { key: 'roarsimon', category: GAME_CATEGORY_MAP.roarsimon, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Chuỗi Hương Vị · Aroma Simon', shortEn: 'ROAR Aroma Simon', tagVi: 'Luyện trí nhớ 4 nốt hương cà phê kèm giai điệu ngũ cung qua 10 vòng tăng tốc + quyền xem lại 1 lần', tagEn: 'Musical 4-pad coffee aroma memory sequence across 10 escalating rounds with keyboard & touch support', isNew: true },
    { key: 'roartyping', category: GAME_CATEGORY_MAP.roartyping, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Phản Xạ Gọi Món · Order Blitz', shortEn: 'ROAR Barista Order Blitz', tagVi: 'Ca cao điểm 45 giây đọc order & ra món siêu tốc (chạm hoặc phím 1–6), Combo x4 & cộng +2s mỗi 6 đơn', tagEn: '45-second café rush serving signature ROAR drinks via fast taps or keys 1–6 with x4 Fever combos', isNew: true },
    { key: 'roarblackjack', category: GAME_CATEGORY_MAP.roarblackjack, icon: <Coins className="w-4 h-4" />, shortVi: 'ROAR Xì Dách Hoàng Gia · 21', shortEn: 'ROAR Royal Blackjack 21', tagVi: 'Đấu bài Xì Dách 21 với Dealer Barista trong 5 ván: Cược chip, Rút/Dằn/Gấp Đôi & săn Xì Bàn 21 ăn 3:2', tagEn: '5-round velvet-table Blackjack 21 vs Barista Dealer with Hit, Stand, Double Down & 3:2 Natural Blackjack', isNew: true },
    { key: 'roarnonogram', category: GAME_CATEGORY_MAP.roarnonogram, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Picross Hạt Vàng · 6×6', shortEn: 'ROAR Bean Picross 6×6', tagVi: 'Giải ô số logic Nonogram 6×6 vẽ nên Tách Espresso, Hạt Robusta, Phin Đồng & Vương Miện ROAR qua 5 màn', tagEn: 'Tactile 6×6 logic Nonogram across 5 coffee pixel artworks with Smart Mark (X), Hint & combo streaks', isNew: true },
    { key: 'roarpinpoint', category: GAME_CATEGORY_MAP.roarpinpoint, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Săn Đỉnh Espresso · 9-Bar', shortEn: 'ROAR 9-Bar Espresso Dial', tagVi: 'Canh chuẩn kim áp suất máy pha Espresso 60fps rơi đúng vùng vàng Crema 9-Bar qua 8 shot tốc độ tăng dần', tagEn: 'Precision 60fps espresso pressure gauge timing challenge: nail the 9-Bar golden Crema sweet spot across 8 shots', isNew: true },
    { key: 'roarflipcard', category: GAME_CATEGORY_MAP.roarflipcard, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Đảo Đèn Pha Lê · 5×5', shortEn: 'ROAR Highland Lights Out', tagVi: 'Chạm đèn đảo trạng thái ô chữ thập (+) thắp sáng toàn bộ dàn đèn Pha Lê Quán Cà Phê qua 6 màn + Gợi ý', tagEn: 'Minimalist 5×5 tactile Lights Out puzzle: flip cross-neighbors to illuminate 6 roastery lantern stages with hints', isNew: true },
    { key: 'roarmole', category: GAME_CATEGORY_MAP.roarmole, icon: <Sprout className="w-4 h-4" />, shortVi: 'ROAR Bảo Vệ Vườn Cà Phê · 40s', shortEn: 'ROAR Highland Farm Guard', tagVi: 'Phản xạ nhanh 40 giây xua bọ đục quả, săn Bọ Hạt Vàng x2 điểm & bảo vệ cây Cà Phê Tây Nguyên khỏi mất combo', tagEn: '40-second reflex rush defending the highland coffee farm: swat berry pests, catch Golden Beans & spare sprouts', isNew: true },
    { key: 'roarvault', category: GAME_CATEGORY_MAP.roarvault, icon: <Lock className="w-4 h-4" />, shortVi: 'ROAR Giải Mã Két Rang · 4 Hạt', shortEn: 'ROAR Mastermind Roast Code', tagVi: 'Suy luận công thức phối trộn 4 dòng hạt bí mật trong 7 lượt đoán từ dấu hiệu Chuẩn Vị & Đúng Hạt', tagEn: 'Deduce the secret 4-bean artisan blend code within 7 attempts using Exact Spot & Right Bean tasting pegs', isNew: true },
    { key: 'roarcybervolley', category: GAME_CATEGORY_MAP.roarcybervolley, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Cyber Volley · Bóng Chuyền Plasma', shortEn: 'ROAR Cyber Volley Neon 1v1', tagVi: 'Bóng chuyền Neon 1v1 60fps: nạp Overdrive tung cú Đập Thiên Thạch sấm sét, đèn sân khấu & âm thanh cực cháy', tagEn: '60fps 1v1 neon plasma volleyball with Overdrive Meteor Spikes, lightning arcs & sweeping concert spotlights', isNew: true },
    { key: 'roarholeio', category: GAME_CATEGORY_MAP.roarholeio, icon: <CircleDot className="w-4 h-4" />, shortVi: 'ROAR Espresso Vortex · Hố Đen 360°', shortEn: 'ROAR Espresso Vortex 360°', tagVi: 'Hole.io 360° nuốt chửng hạt cà phê, xe giao hàng, quầy café tới Tháp Rang & Hố Đen đối thủ · Combo x8', tagEn: 'Viral 360° Hole.io vortex absorber swallowing beans, scooters, cafes, towers & rival vortexes with x8 Fever', isNew: true },
    { key: 'roargravitydash', category: GAME_CATEGORY_MAP.roargravitydash, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Gravity Dash · Đảo Trọng Lực', shortEn: 'ROAR Gravity Dash Neon', tagVi: '1 chạm đảo trọng lực trần-sàn tốc độ ánh sáng, vệt sáng neon, né cổng laser đỏ & đập vỡ pha lê xanh', tagEn: '1-tap hyper-speed gravity-flip runner with luminous ribbon trails, laser gates & shatterable crystals', isNew: true },
    { key: 'roarblockcrush', category: GAME_CATEGORY_MAP.roarblockcrush, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Plasma Ballz · Phá Gạch Chuỗi', shortEn: 'ROAR Plasma Ballz Chain', tagVi: 'Ngắm laser xả chuỗi 40+ bi Plasma nảy âm thanh bắt tai, kích nổ gạch Bom 3×3 & Tia Laser quét sạch hàng', tagEn: 'Aim the laser sight to fire 40+ ricocheting plasma orbs with musical synth pings, 3×3 bombs & row lasers', isNew: true },
    { key: 'roarrhythmbeat', category: GAME_CATEGORY_MAP.roarrhythmbeat, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Cyber Taiko · Trống Hội 3 BPM', shortEn: 'ROAR Cyber Taiko Rhythm', tagVi: 'Gõ trống DON & KA theo 3 nhịp BPM Tây Nguyên rực lửa, ánh sáng sân khấu Fever x2 & Trống Rồng Mega', tagEn: 'Highland festival Taiko rhythm stage across 3 BPM tracks with DON/KA pads, x2 Fever beams & Mega Dragon notes', isNew: true },
    { key: 'roarlasercore', category: GAME_CATEGORY_MAP.roarlasercore, icon: <Crosshair className="w-4 h-4" />, shortVi: 'ROAR Laser Prism · Quang Học Pha Lê', shortEn: 'ROAR Laser Prism Optics', tagVi: 'Xoay Gương Hoàng Kim & Lăng Kính Tách Tia chiếu tia Laser 60fps thắp sáng Pha Lê Rang Xay qua 6 màn', tagEn: 'Real-time glowing raycasting optics puzzle: rotate Golden Mirrors & Splitters across 6 handcrafted crystal stages', isNew: true },
    { key: 'roarroasterytycoon', category: GAME_CATEGORY_MAP.roarroasterytycoon, icon: <Crown className="w-4 h-4" />, shortVi: 'ROAR Empire · Đế Chế Xưởng Rang (Full)', shortEn: 'ROAR Empire Tycoon (Full)', tagVi: 'Game kinh doanh chuyên sâu 30 ngày: sàn hạt nhân, rang mộc, nhân sự, 4 chi nhánh & sự kiện thị trường', tagEn: 'Full 30-day business tycoon: green bean trading, roasting, staff, 4 branches & live market events', isNew: true },
    { key: 'roarroguedeck', category: GAME_CATEGORY_MAP.roarroguedeck, icon: <Swords className="w-4 h-4" />, shortVi: 'ROAR Chiến Thần Thẻ Bài (Full)', shortEn: 'ROAR Roguelike Deckbuilder (Full)', tagVi: 'Roguelike Deckbuilder 6 tầng: 12+ lá bài chiến thuật, tuyển thẻ mới, lửa trại nâng cấp & Boss Hắc Sương', tagEn: '6-floor Slay-the-Spire deckbuilder: card drafting, campfires, burn/block combos & final boss', isNew: true },
    { key: 'roardungeonrpg', category: GAME_CATEGORY_MAP.roardungeonrpg, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Hầm Ngục Đại Ngàn RPG (Full)', shortEn: 'ROAR Dungeon Action RPG (Full)', tagVi: 'Action RPG 60fps 5 tầng hầm ngục: lên cấp chọn kỹ năng, Dash né đạn, chiêu cuối ROAR Nova & Boss cuối', tagEn: '60fps top-down Action RPG across 5 floors with level-up perks, i-frame Dash, ROAR Nova & Boss', isNew: true },
    { key: 'roartacticsgrid', category: GAME_CATEGORY_MAP.roartacticsgrid, icon: <Shield className="w-4 h-4" />, shortVi: 'ROAR Tactics · 8 Linh Vật (Full)', shortEn: 'ROAR Spirits Tactics RPG (Full)', tagVi: 'Chiến thuật theo lượt 4 chương trên sa bàn địa hình 8×6 với biệt đội 4 Linh Vật & tuyệt kỹ riêng', tagEn: '4-chapter turn-based tactical RPG on an 8×6 terrain grid commanding 4 ROAR Spirit Heroes', isNew: true },
    { key: 'roarmetroidrun', category: GAME_CATEGORY_MAP.roarmetroidrun, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Cyber Express · Boss Rush (Full)', shortEn: 'ROAR Cyber Express Platformer (Full)', tagVi: 'Hành động đi cảnh 60fps 3 màn đấu Boss: nhảy kép, nâng pháo 3 tia Spread & chinh phục đỉnh Langbiang', tagEn: '60fps run-and-gun action platformer across 3 boss-rush stages with double-jump & 3X Spread', isNew: true },
    { key: 'roarcaromaster', category: GAME_CATEGORY_MAP.roarcaromaster, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Cờ Caro Cao Nguyên', shortEn: 'ROAR Highland Gomoku', tagVi: 'Đấu trí 5 quân thẳng hàng bàn 13×13 Hạt Robusta vs Arabica Vàng · AI 3 cấp, Gợi ý & Đi lại', tagEn: '13×13 Gomoku strategy duel: Robusta vs Golden Arabica against 3-tier AI with Hint & Undo', isNew: true },
    { key: 'roarbaucuatet', category: GAME_CATEGORY_MAP.roarbaucuatet, icon: <Dices className="w-4 h-4" />, shortVi: 'ROAR Bầu Cua Cao Nguyên', shortEn: 'ROAR Highland Bầu Cua', tagVi: 'Lắc bát gốm Tây Nguyên 3 xúc xắc 6 biểu tượng thủ công · 6 vòng nhân vốn & Bão x3 cực đã', tagEn: 'Vietnamese ceramic-bowl dice game with 6 handcrafted highland icons & 6-round bankroll cup', isNew: true },
    { key: 'roarcuppinglab', category: GAME_CATEGORY_MAP.roarcuppinglab, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Cupping Master', shortEn: 'ROAR Cupping Lab', tagVi: 'Hóa thân chuyên gia Q-Grader đọc thông số độ chua, body & chọn đúng 3 nốt hương qua 5 lô hạt', tagEn: 'Specialty Q-Grader sensory lab: read acidity & body telemetry to identify 3 flavor notes across 5 lots', isNew: true },
    { key: 'roarroastcurve', category: GAME_CATEGORY_MAP.roarroastcurve, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Nhịp Rang 210°C', shortEn: 'ROAR 210°C Roast Curve', tagVi: 'Điều khiển lò trống rang 60fps bằng lửa gas & quạt gió bám sát đường cong vàng + First Crack', tagEn: '60fps Artisan Drum Roaster: balance Gas Burner & Airflow to hug the golden 210°C target curve', isNew: true },
    { key: 'roarwordsearch', category: GAME_CATEGORY_MAP.roarwordsearch, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'ROAR Ô Chữ Cà Phê 8×8', shortEn: 'ROAR Coffee Word Search', tagVi: 'Bảng ô chữ lớn độ tương phản cao siêu dễ đọc, tìm từ khóa Cà Phê & 8 Linh Vật với 3 gợi ý', tagEn: 'High-contrast large-cell 8×8 Vietnamese Coffee & 8 Spirits word search with smart hints', isNew: true },
    { key: 'roaroanquan', category: GAME_CATEGORY_MAP.roaroanquan, icon: <Coins className="w-4 h-4" />, shortVi: 'ROAR Ô Ăn Quan Cao Nguyên', shortEn: 'ROAR Highland Mancala', tagVi: 'Game dân gian Việt Nam dùng hạt Robusta & 2 Quan Đá Bazan Vàng, ăn chuỗi liên hoàn ASMR', tagEn: 'Vietnamese Mancala vs 3-tier AI with Robusta beans, Golden Basalt Quan & chain captures', isNew: true },
    { key: 'roarludo', category: GAME_CATEGORY_MAP.roarludo, icon: <Dices className="w-4 h-4" />, shortVi: 'ROAR Cờ Cá Ngựa Hoàng Gia', shortEn: 'ROAR Royal Ludo', tagVi: 'Tung xúc xắc 3D chọn phe Rồng, Hổ, Sư Tử, Báo Đen · Đá quân về chuồng & leo bậc về đích', tagEn: '4-Mascot Royal Ludo: roll dice, kick rivals back to barn & race up the Home Ladder', isNew: true },
    { key: 'roardripdraw', category: GAME_CATEGORY_MAP.roardripdraw, icon: <Droplets className="w-4 h-4" />, shortVi: 'ROAR Drip Draw · Vẽ Cốt Phin', shortEn: 'ROAR Drip Draw Physics', tagVi: 'Vẽ đường dẫn 1 ngón tay kiểu Happy Glass đưa dòng cốt phin & kem muối vào ly qua 8 màn', tagEn: 'One-finger physics drawing puzzle guiding coffee & cream past steam traps into the ROAR cup', isNew: true },
    { key: 'roarespressopipe', category: GAME_CATEGORY_MAP.roarespressopipe, icon: <Wrench className="w-4 h-4" />, shortVi: 'ROAR Espresso Pipe · Nối Ống', shortEn: 'ROAR Espresso Pipe', tagVi: 'Xoay ống đồng áp suất & bộ trộn Sữa, Cacao, Muối dẫn dòng Espresso tới ly qua 6 màn', tagEn: 'Rotate copper pipes & Milk/Cacao/Salt mixers to route Espresso from boiler to cup in 6 stages', isNew: true },
    { key: 'roarothello', category: GAME_CATEGORY_MAP.roarothello, icon: <CircleDot className="w-4 h-4" />, shortVi: 'ROAR Cờ Lật Bazan 8×8', shortEn: 'ROAR Basalt Othello', tagVi: 'Đấu trí 8×8 lật quân Hạt Rang Đen & Vàng Champagne vs 3 cấp AI, tranh chiếm 4 góc vàng', tagEn: '8×8 Basalt Roast vs Champagne Gold Reversi against 3-tier AI — fight for the 4 Golden Corners', isNew: true },
    { key: 'roarsuika', category: GAME_CATEGORY_MAP.roarsuika, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Suika Drop · Ghép Hạt', shortEn: 'ROAR Suika Drop', tagVi: 'Thả & ghép 9 tầng Hạt Tây Nguyên, Cacao & Trống Rang Hoàng Kim · Cấp Dễ nhập môn', tagEn: 'Physics merge from Pumpkin Seed to Imperial Roaster · Easy-first & 2X Fever', isNew: true },
    { key: 'roarpenalty', category: GAME_CATEGORY_MAP.roarpenalty, icon: <Trophy className="w-4 h-4" />, shortVi: 'ROAR Penalty King 3D', shortEn: 'ROAR Penalty King 3D', tagVi: 'Đá luân lưu 3D sút xoáy & hóa thân Thủ môn cản phá qua 5 vòng Cúp Vàng', tagEn: '3D stadium penalty shootout as Striker & Goalkeeper across 5 Cup stages', isNew: true },
    { key: 'roarnutsort', category: GAME_CATEGORY_MAP.roarnutsort, icon: <Layers className="w-4 h-4" />, shortVi: 'ROAR Nut & Cacao Sort', shortEn: 'ROAR Nut & Cacao Sort', tagVi: 'Rót tầng Hạt Điều, Mắc Ca, Xoài Sấy & Cacao vào hũ thủy tinh ASMR siêu thư giãn', tagEn: 'Tactile glass-jar sorting of ROAR nuts, fruit & cacao with ASMR stereo clinks', isNew: true },
    { key: 'roardarts', category: GAME_CATEGORY_MAP.roardarts, icon: <Crosshair className="w-4 h-4" />, shortVi: 'ROAR Dart Master 501', shortEn: 'ROAR Dart Master 501', tagVi: 'Phi tiêu quán Pub gỗ gụ & đồng thau, ngắm Bullseye 50đ & Triple x3 qua 5 màn', tagEn: 'Royal pub darts with dual-axis crosshair, Bullseye 50 & 5 championship stages', isNew: true },
    { key: 'roarrhythmchef', category: GAME_CATEGORY_MAP.roarrhythmchef, icon: <Coffee className="w-4 h-4" />, shortVi: 'ROAR Rhythm Chef Barista', shortEn: 'ROAR Rhythm Chef', tagVi: 'Đứng quầy pha Phin Sữa Đá, Mocha Cacao & Combo Điều Muối · Happy Hour 2X', tagEn: 'Fast cafe counter serving ROAR coffee, cacao & nut sets with 2X Happy Hour', isNew: true },
    { key: 'roarcyberbeat', category: GAME_CATEGORY_MAP.roarcyberbeat, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Neon Saber Stereo', shortEn: 'ROAR Neon Saber', tagVi: 'Chém đôi khối Neon 3D theo 5 bản nhạc nổi Stereo, Overdrive 4X cực đã', tagEn: '3D neon rhythm cube slasher with 5-track stereo BGM & 4X Overdrive', isNew: true },
    { key: 'roarbasket', category: GAME_CATEGORY_MAP.roarbasket, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Dunk Rush 3D', shortEn: 'ROAR Dunk Rush 3D', tagVi: 'Bóng rổ 3D hiệu ứng lưới Swish +2s, Bóng Lửa ON FIRE & Bóng Vàng 2X', tagEn: '3D arcade basketball with Swish +2s bonus, ON FIRE & 2X Money Balls', isNew: true },
    { key: 'roarsmash', category: GAME_CATEGORY_MAP.roarsmash, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Pickleball Smash', shortEn: 'ROAR Smash Court', tagVi: 'Đấu trường Pickleball 60fps với 3 cấp AI, bóng 3D & cú đập POWER SMASH', tagEn: '60fps Pickleball arena vs 3 AI tiers with 3D arc physics & Power Smash', isNew: true },
    { key: 'roarhex', category: GAME_CATEGORY_MAP.roarhex, icon: <Layers className="w-4 h-4" />, shortVi: 'ROAR Hexa Sort 3D', shortEn: 'ROAR Hexa Sort 3D', tagVi: 'Xếp chồng lục giác 3D tự lật sóng gộp màu, âm Marimba nổi & Búa phá ô', tagEn: 'Viral 3D domino-flip Hexa Sort with stereo marimba chimes & Hammer', isNew: true },
    { key: 'roargalaxy', category: GAME_CATEGORY_MAP.roargalaxy, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Chiến Cơ Thiên Hà', shortEn: 'ROAR Astro Blaster', tagVi: 'Bắn máy bay nâng pháo 5 tia Lv.4, sóng NOVA quét đạn & diệt BOSS khủng', tagEn: 'Arcade space shooter with Lv.4 plasma, NOVA pulse & Dreadnought Bosses', isNew: true },
    { key: 'roardrift', category: GAME_CATEGORY_MAP.roardrift, icon: <Car className="w-4 h-4" />, shortVi: 'ROAR Cao Tốc Neon 3D', shortEn: 'ROAR Neon Drift 3D', tagVi: 'Siêu xe Emerald GT xuyên đèo 3D, vượt sát NEAR MISS & bật NITRO Espresso', tagEn: '3D neon highway racer with Near Miss combos & Nitro boost', isNew: true },
    { key: 'roarpiano', category: GAME_CATEGORY_MAP.roarpiano, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Piano Hoàng Gia', shortEn: 'ROAR Royal Piano Tiles', tagVi: '4 làn phím pha lê (D·F·J·K), tự tay hòa tấu 3 bản nhạc Piano & Fever 2X', tagEn: '4-lane polyphonic Magic Piano Tiles with 3 melodies & 2X Fever', isNew: true },
    { key: 'roargolf', category: GAME_CATEGORY_MAP.roargolf, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Golf Hoàng Gia', shortEn: 'ROAR Highland Mini-Golf', tagVi: '5 hố golf sân cỏ cao nguyên, tường bật, bệ tăng tốc & ghi Hole-in-One', tagEn: '5-hole physics coffee-estate mini-golf with boost pads & bumpers', isNew: true },
    { key: 'roarbowling', category: GAME_CATEGORY_MAP.roarbowling, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Bowling Hoàng Gia 3D', shortEn: 'ROAR Royal Bowling 3D', tagVi: 'Đường băng 3D xoáy Hook, vật lý đổ chuỗi 10 pin STRIKE & TURKEY mãn nhãn', tagEn: '3D hook-spin bowling lanes with realistic 10-pin chain strikes', isNew: true },
    { key: 'roarmaze', category: GAME_CATEGORY_MAP.roarmaze, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Mê Cung Neon', shortEn: 'ROAR Neon Bean Maze', tagVi: 'Săn Hạt Vàng trong mê cung ánh sáng, ăn Ngọc Espresso nuốt gọn 4 Thợ Săn', tagEn: 'Cyber-emerald Pac-Man maze with 4 smart hunters & warp tunnels', isNew: true },
    { key: 'roartienlen', category: GAME_CATEGORY_MAP.roartienlen, icon: <Award className="w-4 h-4" />, shortVi: 'ROAR Tiến Lên Miền Nam', shortEn: 'ROAR Thirteen Cards', tagVi: 'Đánh bài 52 lá với 3 AI Linh Vật — Đôi thông & Tứ quý chặt Heo', tagEn: '4-player Vietnamese Thirteen vs 3 Mascot AI', isNew: true },
    { key: 'roarxiangqi', category: GAME_CATEGORY_MAP.roarxiangqi, icon: <Swords className="w-4 h-4" />, shortVi: 'ROAR Cờ Tướng Hoàng Kim', shortEn: 'ROAR Imperial Xiangqi', tagVi: 'Bàn gỗ Sở Hà - Hán Giới, đấu trí AI Minimax chuẩn luật quốc tế', tagEn: 'Authentic 9×10 Xiangqi vs Minimax AI', isNew: true },
    { key: 'roarsudoku', category: GAME_CATEGORY_MAP.roarsudoku, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Sudoku Hoàng Gia', shortEn: 'ROAR Royal Sudoku', tagVi: 'Sudoku 9×9 3 cấp độ, Ghi Chú Nháp, Gợi Ý & đua tốc độ', tagEn: '9×9 Sudoku with Pencil Notes & Smart Hints', isNew: true },
    { key: 'roarmines', category: GAME_CATEGORY_MAP.roarmines, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Dò Mìn Cao Nguyên', shortEn: 'ROAR Minesweeper Pro', tagVi: '3 cỡ bãi mìn, an toàn lượt đầu, Cắm Cờ & mở nhanh Chord Reveal', tagEn: '3 grid sizes, safe first tap & Chord Reveal', isNew: true },
    { key: 'roarairhockey', category: GAME_CATEGORY_MAP.roarairhockey, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Khúc Côn Cầu Neon', shortEn: 'ROAR Neon Air Hockey', tagVi: 'Bàn đấu 60fps kéo tay trực tiếp, đập Power Smash chạm 5 bàn', tagEn: '60fps Neon Air Hockey first-to-5 vs 3 AI tiers', isNew: true },
    { key: 'roarstackjump', category: GAME_CATEGORY_MAP.roarstackjump, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Nhảy Bậc Đỉnh Cao', shortEn: 'ROAR Highland Sky Jump', tagVi: 'Nhảy xuyên tầng mây, bật Lò Xo Vàng & Tên Lửa Espresso', tagEn: 'Endless sky climber with springs & jetpacks', isNew: true },
    { key: 'roarbilliards', category: GAME_CATEGORY_MAP.roarbilliards, icon: <Target className="w-4 h-4" />, shortVi: 'ROAR Bida 8 Bi Hoàng Gia', shortEn: 'ROAR Royal Billiards', tagVi: 'Vật lý chuẩn, đường ngắm laser & tiếng bi ngà sống động', tagEn: 'Realistic 8-ball physics & ghost-ball aim' },
    { key: 'roarangry', category: GAME_CATEGORY_MAP.roarangry, icon: <Flame className="w-4 h-4" />, shortVi: 'ROAR Rồng Phá Thành', shortEn: 'ROAR Slingshot Siege', tagVi: 'Kéo ná bắn 4 Linh Vật kích nổ TNT & phá thành đá', tagEn: 'Mascot slingshot destruction & TNT chains' },
    { key: 'roarsolitaire', category: GAME_CATEGORY_MAP.roarsolitaire, icon: <Award className="w-4 h-4" />, shortVi: 'ROAR Bài Tây Hoàng Gia', shortEn: 'ROAR Grand Solitaire', tagVi: 'Klondike nhung lục ngọc, bộ bài 8 Linh Vật 1 chạm', tagEn: 'Luxury Klondike with 8-Mascot court cards' },
    { key: 'roarchessmaster', category: GAME_CATEGORY_MAP.roarchessmaster, icon: <Crown className="w-4 h-4" />, shortVi: 'ROAR Cờ Vua Hoàng Gia', shortEn: 'ROAR Grandmaster Chess', tagVi: 'Cờ Vua chuẩn quốc tế 3 cấp AI Minimax bàn gỗ óc chó', tagEn: 'Full Chess with 3 AI Minimax tiers' },
    { key: 'roartetris', category: GAME_CATEGORY_MAP.roartetris, icon: <Layers className="w-4 h-4" />, shortVi: 'ROAR Xếp Gạch Hoàng Kim', shortEn: 'ROAR Imperial Tetrix', tagVi: 'Khối đá quý 3D, Ghost Piece, Giữ Gạch & tia sét x4', tagEn: '3D jewel Tetrix with Hold, Ghost & lightning' },
    { key: 'roardragonrun', category: GAME_CATEGORY_MAP.roardragonrun, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Rồng Không Kích', shortEn: 'ROAR Dragon Sky Raid', tagVi: 'Rồng Thăng Long xuyên mây nâng đạn diệt Chiến Hạm Boss', tagEn: 'Imperial Dragon arcade sky shoot-em-up' },
    { key: 'roarmahjong', category: GAME_CATEGORY_MAP.roarmahjong, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'ROAR Mạt Chược Chill', shortEn: 'ROAR Mahjong Chill', tagVi: 'Ghép quân bài trúc tre 3D Zen & nhạc Lo-Fi', tagEn: 'Zen 3D bamboo mahjong solitaire' },
    { key: 'roarmotor', category: GAME_CATEGORY_MAP.roarmotor, icon: <Car className="w-4 h-4" />, shortVi: 'ROAR Lái Xe Cao Nguyên', shortEn: 'ROAR Hill Climb Coffee', tagVi: 'Lái xe Jeep giao cà phê vượt đồi Tây Nguyên', tagEn: 'Highland coffee jeep hill climb' },
    { key: 'roarchess', category: GAME_CATEGORY_MAP.roarchess, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'ROAR Cờ Caro Đấu Trí', shortEn: 'ROAR Gomoku Arena', tagVi: 'Cờ Caro 13×13 đấu trí AI Cao Thủ 3 cấp độ', tagEn: '13×13 tactical Gomoku AI duel' },
    { key: 'roarfish', category: GAME_CATEGORY_MAP.roarfish, icon: <Anchor className="w-4 h-4" />, shortVi: 'ROAR Câu Cá Chill', shortEn: 'ROAR Highland Fishing', tagVi: 'Câu cá hồ Lắk hoàng hôn săn cá Koi vàng', tagEn: 'Sunset highland lake chill fishing' },
    { key: 'roartower', category: GAME_CATEGORY_MAP.roartower, icon: <Shield className="w-4 h-4" />, shortVi: 'ROAR Thủ Thành Cà Phê', shortEn: 'ROAR Highland Defense', tagVi: 'Xây 4 tháp Espresso, Cold Brew & Phin diệt Boss', tagEn: '4-tower coffee highland defense' },
    { key: 'roarzuma', category: GAME_CATEGORY_MAP.roarzuma, icon: <Sparkles className="w-4 h-4" />, shortVi: 'ROAR Zuma Cổ Tự', shortEn: 'ROAR Zuma', tagVi: 'Bắn bi cổ tự nổ Chain x5', tagEn: 'Temple marble chain' },
    { key: 'roarsurvivor', category: GAME_CATEGORY_MAP.roarsurvivor, icon: <Shield className="w-4 h-4" />, shortVi: 'ROAR Survivor.io', shortEn: 'ROAR Survivor', tagVi: 'Sinh tồn 360° nâng chiêu diệt BOSS', tagEn: '360° roguelite survival' },
    { key: 'roarhelix', category: GAME_CATEGORY_MAP.roarhelix, icon: <Layers className="w-4 h-4" />, shortVi: 'ROAR Helix Drop 3D', shortEn: 'ROAR Helix Drop', tagVi: 'Tháp xoắn 3D Cầu Lửa phá tầng', tagEn: '3D tower fireball smash' },
    { key: 'roarminer', category: GAME_CATEGORY_MAP.roarminer, icon: <Pickaxe className="w-4 h-4" />, shortVi: 'ROAR Đào Vàng', shortEn: 'ROAR Gold Miner', tagVi: 'Gắp vàng kim cương & Shop nâng cấp', tagEn: 'Classic gold miner + shop' },
    { key: 'roararcher', category: GAME_CATEGORY_MAP.roararcher, icon: <Crosshair className="w-4 h-4" />, shortVi: 'ROAR Cung Thủ', shortEn: 'ROAR Archer Duel', tagVi: 'Bắn cung gió cao nguyên & Tên Sấm', tagEn: 'Physics bow & wind duel' },
    { key: 'bubblepop', category: GAME_CATEGORY_MAP.bubblepop, icon: <CircleDot className="w-4 h-4" />, shortVi: 'Bubble Pop', shortEn: 'Bubble Pop', tagVi: 'Bắn bóng hương vị nổ chuỗi', tagEn: 'Bank-shot bubble pop' },
    { key: 'brickbreaker', category: GAME_CATEGORY_MAP.brickbreaker, icon: <Grid3X3 className="w-4 h-4" />, shortVi: 'Brick Breaker', shortEn: 'Brick Breaker', tagVi: 'Phá gạch x3 Bi & Laser', tagEn: 'x3 Multi-ball smash' },
    { key: 'flappyeagle', category: GAME_CATEGORY_MAP.flappyeagle, icon: <Bird className="w-4 h-4" />, shortVi: 'Flappy Eagle', shortEn: 'Flappy Eagle', tagVi: 'Đại bàng vượt Phin Cầu Đất', tagEn: 'Highland eagle flight' },
    { key: 'slitherbean', category: GAME_CATEGORY_MAP.slitherbean, icon: <Waves className="w-4 h-4" />, shortVi: 'Slither Bean', shortEn: 'Slither Bean', tagVi: 'Rắn săn hạt đấu trường 360°', tagEn: '360° snake arena' },
    { key: 'knifehit', category: GAME_CATEGORY_MAP.knifehit, icon: <Target className="w-4 h-4" />, shortVi: 'Knife Hit', shortEn: 'Knife Hit', tagVi: 'Phóng dao phá thùng BOSS', tagEn: 'Roaster barrel throw' },
    { key: 'cutbean', category: GAME_CATEGORY_MAP.cutbean, icon: <Scissors className="w-4 h-4" />, shortVi: 'Cut the Bean', shortEn: 'Cut the Bean', tagVi: 'Cắt dây vật lý hứng 3 Sao', tagEn: 'Cut-the-rope physics' },
    { key: 'plinko', category: GAME_CATEGORY_MAP.plinko, icon: <CircleDot className="w-4 h-4" />, shortVi: 'ROAR Plinko', shortEn: 'ROAR Plinko', tagVi: 'Thả hạt vàng nảy x5', tagEn: 'Golden bean x5 drop' },
    { key: 'clawmachine', category: GAME_CATEGORY_MAP.clawmachine, icon: <Hand className="w-4 h-4" />, shortVi: 'Máy Gắp Linh Vật', shortEn: 'Claw Machine', tagVi: 'Gắp 8 linh vật ROAR', tagEn: 'Grab 8 ROAR mascots' },
    { key: 'coffeejam', category: GAME_CATEGORY_MAP.coffeejam, icon: <Truck className="w-4 h-4" />, shortVi: 'Coffee Jam', shortEn: 'Coffee Jam', tagVi: 'Giải cứu xe giao cà phê', tagEn: 'Roastery traffic puzzle' },
    { key: 'scratchcard', category: GAME_CATEGORY_MAP.scratchcard, icon: <Ticket className="w-4 h-4" />, shortVi: 'Thẻ Cào R-O-A-R', shortEn: 'Scratch & Roar', tagVi: 'Cào nhũ vàng săn lộc', tagEn: 'Gold foil scratch win' },
    { key: 'beattap', category: GAME_CATEGORY_MAP.beattap, icon: <Music className="w-4 h-4" />, shortVi: 'ROAR Beat Tap', shortEn: 'ROAR Beat Tap', tagVi: 'Bắt nhịp 4 làn R-O-A-R', tagEn: '4-lane rhythm tap' },
    { key: 'roar2048', category: GAME_CATEGORY_MAP.roar2048, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'ROAR 2048', shortEn: 'ROAR 2048', tagVi: 'Tiến hóa cà phê 2048', tagEn: '2048 coffee evolution' },
    { key: 'coffeeconnect', category: GAME_CATEGORY_MAP.coffeeconnect, icon: <Sparkles className="w-4 h-4" />, shortVi: 'Coffee Connect', shortEn: 'Coffee Connect', tagVi: 'Nối cặp hương vị Pikachu', tagEn: 'Classic flavor connect' },
    { key: 'roarfarm', category: GAME_CATEGORY_MAP.roarfarm, icon: <Sprout className="w-4 h-4" />, shortVi: 'ROAR Farm', shortEn: 'ROAR Farm', tagVi: 'Nông trại Tây Nguyên', tagEn: 'Idle highland farm' },
    { key: 'phindrip', category: GAME_CATEGORY_MAP.phindrip, icon: <Droplets className="w-4 h-4" />, shortVi: 'Phin Drip', shortEn: 'Phin Drip', tagVi: 'Canh nhịp chiết xuất vàng', tagEn: 'Golden phin rhythm' },
    { key: 'latteart', category: GAME_CATEGORY_MAP.latteart, icon: <Palette className="w-4 h-4" />, shortVi: 'Latte Art', shortEn: 'Latte Art', tagVi: 'Vẽ bọt sữa nghệ thuật', tagEn: 'Precision milk pour' },
    { key: 'roaster', category: GAME_CATEGORY_MAP.roaster, icon: <Flame className="w-4 h-4" />, shortVi: 'Master Roaster', shortEn: 'Master Roaster', tagVi: 'Rang hạt chuẩn nhiệt', tagEn: 'Drum roast curve lab' },
    { key: 'phinstack', category: GAME_CATEGORY_MAP.phinstack, icon: <Layers className="w-4 h-4" />, shortVi: 'Phin Stack', shortEn: 'Phin Stack', tagVi: 'Xếp tháp phin 1 chạm', tagEn: 'One-tap Phin tower' },
    { key: 'pinball', category: GAME_CATEGORY_MAP.pinball, icon: <Zap className="w-4 h-4" />, shortVi: 'ROAR Pinball', shortEn: 'ROAR Pinball', tagVi: 'Bắn bi 2D Multi-Ball', tagEn: 'Highland 2D pinball' },
    { key: 'beandash', category: GAME_CATEGORY_MAP.beandash, icon: <Navigation className="w-4 h-4" />, shortVi: 'Bean Dash', shortEn: 'Bean Dash', tagVi: 'Shipper chạy 3 làn', tagEn: '3-lane coffee runner' },
    { key: 'wordbrew', category: GAME_CATEGORY_MAP.wordbrew, icon: <Type className="w-4 h-4" />, shortVi: 'Word Brew', shortEn: 'Word Brew', tagVi: 'Ô chữ cà phê mỗi ngày', tagEn: 'Daily coffee wordle' },
    { key: 'mergecup', category: GAME_CATEGORY_MAP.mergecup, icon: <CupSoda className="w-4 h-4" />, shortVi: 'Merge Cup', shortEn: 'Merge Cup', tagVi: 'Hợp nhất kiểu Suika', tagEn: 'Suika coffee drop' },
    { key: 'tripletile', category: GAME_CATEGORY_MAP.tripletile, icon: <Layers className="w-4 h-4" />, shortVi: 'Triple Tile', shortEn: 'Triple Tile', tagVi: 'Ghép 3 tầng xoắn não', tagEn: '3-tier tile match' },
    { key: 'layersort', category: GAME_CATEGORY_MAP.layersort, icon: <Droplets className="w-4 h-4" />, shortVi: 'Layer Sort', shortEn: 'Layer Sort', tagVi: 'Rót tầng cà phê chill', tagEn: 'ASMR coffee sort' },
    { key: 'baristarush', category: GAME_CATEGORY_MAP.baristarush, icon: <Coffee className="w-4 h-4" />, shortVi: 'Barista Rush', shortEn: 'Barista Rush', tagVi: 'Pha chế tính giờ', tagEn: 'Speed barista rush' },
    { key: 'woodbolts', category: GAME_CATEGORY_MAP.woodbolts, icon: <Wrench className="w-4 h-4" />, shortVi: 'Gỡ Thanh Gỗ', shortEn: 'Wood Bolts', tagVi: 'Tháo ốc vật lý trọng lực', tagEn: 'Gravity nuts & bolts' },
    { key: 'fruitninja', category: GAME_CATEGORY_MAP.fruitninja, icon: <Swords className="w-4 h-4" />, shortVi: 'Fruit Ninja', shortEn: 'Fruit Ninja', tagVi: 'Chém trái cây Dojo', tagEn: 'Blade slice dojo' },
    { key: 'candysaga', category: GAME_CATEGORY_MAP.candysaga, icon: <Candy className="w-4 h-4" />, shortVi: 'Candy Saga', shortEn: 'Candy Saga', tagVi: 'Nối kẹo sấm chớp', tagEn: 'Match-3 lightning saga' },
    { key: 'cubeaway', category: GAME_CATEGORY_MAP.cubeaway, icon: <Box className="w-4 h-4" />, shortVi: 'Cube Away 3D', shortEn: 'Cube Away 3D', tagVi: 'Gỡ khối xoay 360°', tagEn: '360° 3D cube puzzle' },
    { key: 'blockblast', category: GAME_CATEGORY_MAP.blockblast, icon: <LayoutGrid className="w-4 h-4" />, shortVi: 'Block Blast', shortEn: 'Block Blast', tagVi: 'Xếp khối nổ combo', tagEn: 'Puzzle block combos' },
    { key: 'wheel', category: GAME_CATEGORY_MAP.wheel, icon: <Disc3 className="w-4 h-4" />, shortVi: 'Vòng Quay', shortEn: 'Lucky Wheel', tagVi: 'Quay trúng quà ngay', tagEn: 'Spin for instant gifts' },
    { key: 'shake', category: GAME_CATEGORY_MAP.shake, icon: <Smartphone className="w-4 h-4" />, shortVi: 'Lắc Điện Thoại', shortEn: 'Shake & Win', tagVi: 'Lắc tay rinh lộc', tagEn: 'Shake for lucky drops' },
    { key: 'fortune', category: GAME_CATEGORY_MAP.fortune, icon: <ScrollText className="w-4 h-4" />, shortVi: 'Xin Xăm Cà Phê', shortEn: 'Fortune Stick', tagVi: 'Rút quẻ gu cà phê', tagEn: 'Draw coffee fortune' },
    { key: 'quiz', category: GAME_CATEGORY_MAP.quiz, icon: <HelpCircle className="w-4 h-4" />, shortVi: 'Gu 8 Linh Vật', shortEn: 'Taste Quiz', tagVi: 'Khám phá gu vị', tagEn: 'Find your roast profile' },
    { key: 'memory', category: GAME_CATEGORY_MAP.memory, icon: <Brain className="w-4 h-4" />, shortVi: 'Lật Thẻ', shortEn: 'Memory Match', tagVi: 'Thử thách trí nhớ', tagEn: 'Flip & match pairs' },
    { key: 'harvest', category: GAME_CATEGORY_MAP.harvest, icon: <Sprout className="w-4 h-4" />, shortVi: 'Hứng Hạt', shortEn: 'Harvest', tagVi: 'Hứng hạt cao nguyên', tagEn: 'Catch ripe cherries' },
    { key: 'mystery', category: GAME_CATEGORY_MAP.mystery, icon: <PackageOpen className="w-4 h-4" />, shortVi: 'Hộp Bí Ẩn', shortEn: 'Mystery Box', tagVi: 'Mở rương săn quà', tagEn: 'Unbox secret rewards' },
  ];

  const normalizeGameSearch = useCallback((raw: string) => {
    return raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .trim();
  }, []);

  const normalizedSearch = useMemo(
    () => normalizeGameSearch(gameSearch),
    [gameSearch, normalizeGameSearch]
  );

  const matchesGameQuery = useCallback(
    (g: (typeof gameMetaList)[number], query: string) => {
      if (!query) return true;
      const cfg = configs.find((c) => c.game_key === g.key);
      const haystack = normalizeGameSearch(
        [
          g.shortVi,
          g.shortEn,
          g.tagVi,
          g.tagEn,
          g.key,
          GAME_URL_SLUGS[g.key] || '',
          cfg?.title_vi || '',
          cfg?.title_en || '',
          cfg?.subtitle_vi || '',
          cfg?.subtitle_en || '',
        ].join(' ')
      );
      const tokens = query.split(/\s+/).filter(Boolean);
      return tokens.every((tok) => haystack.includes(tok));
    },
    [configs, normalizeGameSearch]
  );

  const searchedGames = useMemo(
    () =>
      normalizedSearch
        ? gameMetaList.filter((g) => matchesGameQuery(g, normalizedSearch))
        : gameMetaList,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedSearch, matchesGameQuery]
  );

  const filteredGames = useMemo(
    () => {
      if (normalizedSearch) {
        return searchedGames;
      }
      return activeCategory === 'all'
        ? gameMetaList
        : gameMetaList.filter((g) => g.category === activeCategory);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCategory, normalizedSearch, searchedGames]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<GameCategoryKey, number> = {
      all: gameMetaList.length,
      action: 0,
      arcade: 0,
      barista: 0,
      puzzle: 0,
      strategy: 0,
      brain: 0,
      lucky: 0,
    };
    for (const g of gameMetaList) counts[g.category] += 1;
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const primaryTrackRef = useRef<HTMLDivElement | null>(null);
  const firstTrackRefs = useRef<Partial<Record<GameKey, HTMLButtonElement | null>>>({});
  const isInteractingRef = useRef(false);
  const pauseUntilRef = useRef(0);
  const floatScrollRef = useRef(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [isCarouselOverflowing, setIsCarouselOverflowing] = useState(true);
  const [isGameFullscreen, setIsGameFullscreen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 768 && Boolean(gameSlug || searchParams.get('game'))
  );
  const [isWideStage, setIsWideStage] = useState<boolean>(false);
  const [catalogFilterTab, setCatalogFilterTab] = useState<'all' | 'easy' | 'new' | 'favorites' | 'played'>('all');
  const [favoriteGames, setFavoriteGames] = useState<GameKey[]>(() => {
    try {
      const raw = localStorage.getItem('roar_favorite_games_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return ['roarsuika', 'roarpenalty', 'roarnutsort'];
  });

  const toggleFavoriteGame = useCallback((gKey: GameKey) => {
    setFavoriteGames((prev) => {
      const exists = prev.includes(gKey);
      const next = exists ? prev.filter((k) => k !== gKey) : [gKey, ...prev].slice(0, 30);
      try {
        localStorage.setItem('roar_favorite_games_v1', JSON.stringify(next));
      } catch {
        // ignore storage failure
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isGameFullscreen) {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // On wide desktop monitors, also request native browser fullscreen for true edge-to-edge widescreen play
    if (window.innerWidth >= 1024 && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsGameFullscreen(false);
    };
    const onFsChange = () => {
      if (!document.fullscreenElement && window.innerWidth >= 1024) {
        setIsGameFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [isGameFullscreen]);

  const shouldRunCarousel = !normalizedSearch && (activeCategory === 'all' || isCarouselOverflowing);

  useEffect(() => {
    const measureOverflow = () => {
      const container = carouselRef.current;
      const track = primaryTrackRef.current;
      if (!container || !track) return;
      setIsCarouselOverflowing(track.scrollWidth > container.clientWidth + 4);
    };
    measureOverflow();
    const raf = window.requestAnimationFrame(measureOverflow);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureOverflow) : null;
    if (ro && carouselRef.current) ro.observe(carouselRef.current);
    if (ro && primaryTrackRef.current) ro.observe(primaryTrackRef.current);
    window.addEventListener('resize', measureOverflow);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', measureOverflow);
    };
  }, [activeCategory, filteredGames.length, lang, user]);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    floatScrollRef.current = 0;

    if (!shouldRunCarousel) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isCompactViewport =
      typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
    if (reducedMotion || isCompactViewport) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(48, Math.max(0, now - lastTs));
      lastTs = now;
      const trackWidth = primaryTrackRef.current?.scrollWidth || el.scrollWidth / 2;
      if (
        !carouselPaused &&
        !isInteractingRef.current &&
        now >= pauseUntilRef.current &&
        el.scrollWidth > el.clientWidth + 4 &&
        trackWidth > 0
      ) {
        floatScrollRef.current += dt * 0.036; // ~36px/sec silky glide
        if (floatScrollRef.current >= trackWidth) {
          floatScrollRef.current -= trackWidth;
        }
        el.scrollLeft = floatScrollRef.current;
      } else {
        floatScrollRef.current = el.scrollLeft;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [carouselPaused, activeCategory, shouldRunCarousel]);

  const getGameShareUrl = useCallback(
    (key: GameKey) => buildCanonicalShareUrl(localePath(`/play/${GAME_URL_SLUGS[key]}`)),
    [localePath]
  );

  const handleCopyGameLink = useCallback(
    async (key: GameKey, title?: string) => {
      const url = getGameShareUrl(key);
      await copyShareText(url);
      setCopiedGameKey(key);
      showToast(
        t(
          `Đã sao chép link game${title ? ` ${title}` : ''}: /play/${GAME_URL_SLUGS[key]}`,
          `Copied game link${title ? ` (${title})` : ''}: /play/${GAME_URL_SLUGS[key]}`
        )
      );
      window.setTimeout(() => {
        setCopiedGameKey((curr) => (curr === key ? null : curr));
      }, 2200);
    },
    [getGameShareUrl, showToast, t]
  );

  const handleShareGameLink = useCallback(
    async (key: GameKey, title: string, subtitle?: string) => {
      const url = getGameShareUrl(key);
      const text =
        lang === 'en'
          ? `Play ${title} at ROAR COFFEE® and win real specialty coffee rewards!${subtitle ? ` ${subtitle}` : ''}`
          : `Chơi ngay ${title} tại ROAR COFFEE® săn quà cà phê đặc sản miễn phí!${subtitle ? ` ${subtitle}` : ''}`;
      if (canUseNativeShare()) {
        try {
          await navigator.share({ title: `ROAR COFFEE® — ${title}`, text, url });
          return;
        } catch {
          // fallback to clipboard copy
        }
      }
      await handleCopyGameLink(key, title);
    },
    [getGameShareUrl, handleCopyGameLink, lang]
  );

  const selectGameFromCarousel = useCallback(
    (key: GameKey) => {
      pauseUntilRef.current = performance.now() + 3500;
      setActiveGame(key);
      setLastPlayedGame(key);
      const localHub = loadLocalGameProgressHub();
      saveLocalGameProgressHub({ ...localHub, lastPlayedGame: key });
      navigate(localePath(`/play/${GAME_URL_SLUGS[key]}`), { replace: true });
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setIsGameFullscreen(true);
      }
      const btn = firstTrackRefs.current[key];
      if (btn) {
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    },
    [localePath, navigate]
  );

  useEffect(() => {
    const resolved =
      resolveGameKeyFromParam(gameSlug) ||
      resolveGameKeyFromParam(searchParams.get('game'));
    if (resolved) {
      setActiveGame(resolved);
      if (!gameSlug) {
        navigate(localePath(`/play/${GAME_URL_SLUGS[resolved]}`), { replace: true });
      }
      pauseUntilRef.current = performance.now() + 3500;
      const timer = window.setTimeout(() => {
        const btn = firstTrackRefs.current[resolved];
        if (btn) {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [gameSlug, searchParams, localePath, navigate]);

  useEffect(() => {
    const cfg = configs.find((c) => c.game_key === activeGame);
    if (cfg) {
      document.title = `${lang === 'en' ? cfg.title_en : cfg.title_vi} | ROAR COFFEE®`;
    }
  }, [activeGame, configs, lang]);

  useEffect(() => {
    return () => {
      resetGamePauseState();
      roarGameThemeMusic.stopTheme();
      gameSound.stopAllBgm();
    };
  }, []);

  const handleToggleGlobalSfx = useCallback(() => {
    const nextMuted = !sfxMuted;
    if (!nextMuted) {
      ensureLoudspeakerAudioSession(true);
    }
    gameSound.setMuted(nextMuted);
    roarGameThemeMusic.setMuted(nextMuted);
    setSfxMuted(nextMuted);
    if (nextMuted) {
      roarGameThemeMusic.stopTheme();
      setThemeMusicPlaying(false);
      setLofiOn(false);
      setActiveDjTrack(null);
    } else {
      gameSound.tick();
    }
  }, [sfxMuted]);

  const handleActivateGameTheme = useCallback(() => {
    ensureLoudspeakerAudioSession(true);
    if (sfxMuted) {
      gameSound.setMuted(false);
      roarGameThemeMusic.setMuted(false);
      setSfxMuted(false);
    }
    if (audioMode === 'game_theme' && themeMusicPlaying) {
      roarGameThemeMusic.stopTheme();
      setThemeMusicPlaying(false);
      return;
    }
    gameSound.stopAllBgm();
    setActiveDjTrack(null);
    setLofiOn(false);
    setAudioMode('game_theme');
    roarGameThemeMusic.startTheme(activeGame, {
      difficultyBoost: currentDiffMeta.bpmBoost,
      bossMode: isBossStage,
    });
    setThemeMusicPlaying(true);
    gameSound.emitVfx('combo', 1.05, activeThemeSpec.accent, activeThemeSpec.genre.toUpperCase());
  }, [
    sfxMuted,
    audioMode,
    themeMusicPlaying,
    activeGame,
    currentDiffMeta.bpmBoost,
    isBossStage,
    activeThemeSpec.accent,
    activeThemeSpec.genre,
  ]);

  const handleToggleGlobalLofi = useCallback(() => {
    ensureLoudspeakerAudioSession(true);
    if (sfxMuted) {
      gameSound.setMuted(false);
      roarGameThemeMusic.setMuted(false);
      setSfxMuted(false);
    }
    if (anyMusicPlaying) {
      roarGameThemeMusic.stopTheme();
      gameSound.stopAllBgm();
      setThemeMusicPlaying(false);
      setLofiOn(false);
      setActiveDjTrack(null);
    } else if (audioMode === 'dj') {
      const started = gameSound.startDjTrack('neon_edm');
      setLofiOn(started);
      setActiveDjTrack(started ? 'neon_edm' : null);
      setThemeMusicPlaying(false);
    } else {
      gameSound.stopAllBgm();
      setActiveDjTrack(null);
      setLofiOn(false);
      roarGameThemeMusic.startTheme(activeGame, {
        difficultyBoost: currentDiffMeta.bpmBoost,
        bossMode: isBossStage,
      });
      setThemeMusicPlaying(true);
    }
  }, [sfxMuted, anyMusicPlaying, audioMode, activeGame, currentDiffMeta.bpmBoost, isBossStage]);

  const handleSelectDjTrack = useCallback(
    (trackId: DjTrackId) => {
      ensureLoudspeakerAudioSession(true);
      if (sfxMuted) {
        gameSound.setMuted(false);
        roarGameThemeMusic.setMuted(false);
        setSfxMuted(false);
      }
      if (audioMode === 'dj' && activeDjTrack === trackId) {
        gameSound.stopDjTrack();
        gameSound.stopLofi();
        setActiveDjTrack(null);
        setLofiOn(false);
        return;
      }
      roarGameThemeMusic.stopTheme();
      setThemeMusicPlaying(false);
      setAudioMode('dj');
      const ok = gameSound.startDjTrack(trackId);
      setActiveDjTrack(ok ? trackId : null);
      setLofiOn(ok);
      if (ok) {
        const meta = DJ_SOUNDTRACKS.find((tr) => tr.id === trackId);
        if (meta) {
          gameSound.emitVfx('combo', 1.1, meta.accent, `${meta.bpm} BPM!`);
        }
      }
    },
    [sfxMuted, audioMode, activeDjTrack]
  );

  const handleSelectCampaignDifficulty = useCallback(
    (difficulty: CampaignDifficultyId) => {
      gameSound.tick();
      const updated = saveGameCampaignSelection(activeGame, difficulty);
      setCampaignRecord(updated);
      const diff = getDifficultyMeta(difficulty);
      const st = getStageMeta(updated.tiers[difficulty]?.selectedStage || 1);
      gameSound.emitVfx('combo', 1.0, diff.accent, `${diff.labelVi.toUpperCase()} ×${diff.multiplier}`);
      if (st.isBoss) {
        gameSound.dragonBossWarning();
      }
    },
    [activeGame]
  );

  const handleSelectCampaignStage = useCallback(
    (stage: number) => {
      gameSound.tick();
      const updated = saveGameCampaignSelection(activeGame, campaignRecord.selectedDifficulty, stage);
      setCampaignRecord(updated);
      const st = getStageMeta(stage);
      if (st.isBoss) {
        gameSound.dragonBossWarning();
        gameSound.emitVfx('boss', 1.35, '#EF4444', st.bossKind === 'final' ? 'ĐẠI BOSS VÒNG 10!' : 'MINI-BOSS VÒNG 5!');
      } else {
        gameSound.emitVfx('combo', 0.95, '#C6A667', `VÒNG ${stage}/10`);
      }
      if (startedGameSession === activeGame) {
        resetGamePauseState();
        setGameResetNonce((n) => n + 1);
      }
    },
    [activeGame, campaignRecord.selectedDifficulty, startedGameSession]
  );

  const handleToggleHifiMode = useCallback(() => {
    const next = !hifiBoostOn;
    gameSound.setHifiMode(next);
    setHifiBoostOn(next);
    gameSound.tick();
  }, [hifiBoostOn]);

  const handleToggleHaptics = useCallback(() => {
    const next = !hapticsOn;
    gameSound.setHapticsEnabled(next);
    setHapticsOn(next);
    gameSound.tick();
  }, [hapticsOn]);

  const handleVolumeChange = useCallback((pct: number) => {
    setAudioVolume(pct);
    gameSound.setVolume(pct / 100);
  }, []);

  const STARTER_FRIENDLY_KEYS = useMemo<Set<GameKey>>(
    () =>
      new Set<GameKey>([
        'roarfrogger',
        'roarinvaders',
        'roarsnakegrid',
        'roarbreakmatch',
        'roartapbrew',
        'roarlattepour',
        'roarfloodfill',
        'roarmatchpair',
        'roarwarcard',
        'roardecoder',
        'roarbrewdef',
        'roarcafejump',
        'roarespressoshot',
        'roarmusicbeat',
        'roarflipsaga',
        'roarsprintcup',
        'roarbattleship',
        'roarwordle',
        'roaryatzy',
        'roarstroop',
        'roarkakuro',
        'roardashserve',
        'roarmancala',
        'roarsliding15',
        'roarkingdom',
        'roarscale',
        'roartrivia',
        'roardomino',
        'roarcheckers',
        'roarconnect4',
        'roarsimon',
        'roartyping',
        'roarblackjack',
        'roarnonogram',
        'roarpinpoint',
        'roarflipcard',
        'roarmole',
        'roarvault',
        'roarcybervolley',
        'roarholeio',
        'roargravitydash',
        'roarblockcrush',
        'roarrhythmbeat',
        'roarlasercore',
        'roarroasterytycoon',
        'roarroguedeck',
        'roardungeonrpg',
        'roartacticsgrid',
        'roarmetroidrun',
        'roarcaromaster',
        'roarbaucuatet',
        'roarcuppinglab',
        'roarroastcurve',
        'roarwordsearch',
        'roaroanquan',
        'roarludo',
        'roardripdraw',
        'roarespressopipe',
        'roarothello',
        'roarsuika',
        'roarnutsort',
        'roarpenalty',
        'roardarts',
        'roarrhythmchef',
        'wheel',
        'shake',
        'scratchcard',
        'plinko',
        'clawmachine',
        'memory',
        'candysaga',
        'fruitninja',
        'roar2048',
        'bubblepop',
        'roarfish',
        'roarmahjong',
        'roarminer',
      ]),
    []
  );

  const handlePickRandomGame = useCallback(() => {
    const pool = filteredGames.length > 1 ? filteredGames.filter((g) => g.key !== activeGame) : gameMetaList.filter((g) => g.key !== activeGame);
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    gameSound.comboStreakChime(2);
    selectGameFromCarousel(pick.key);
    setCatalogOpen(false);
    showToast(
      lang === 'en'
        ? `Lucky Pick: ${pick.shortEn}!`
        : `Gợi ý ngẫu nhiên: ${pick.shortVi}!`
    );
  }, [filteredGames, gameMetaList, activeGame, selectGameFromCarousel, showToast, lang]);

  const handleStepActiveGame = useCallback(
    (dir: -1 | 1) => {
      const list = filteredGames.length > 1 ? filteredGames : gameMetaList;
      if (list.length <= 1) return;
      const curIdx = Math.max(0, list.findIndex((g) => g.key === activeGame));
      const nextItem = list[(curIdx + dir + list.length) % list.length];
      gameSound.tick();
      selectGameFromCarousel(nextItem.key);
    },
    [filteredGames, gameMetaList, activeGame, selectGameFromCarousel]
  );

  // Pro arcade keyboard shortcuts: F = Fullscreen, M = Mute, P = Pause/Resume (ignored while typing)
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        gameSound.tick();
        setIsGameFullscreen((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleGlobalSfx();
      } else if ((e.key === 'p' || e.key === 'P') && startedGameSession === activeGame) {
        e.preventDefault();
        gameSound.tick();
        toggleGamePause();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [handleToggleGlobalSfx, startedGameSession, activeGame]);

  const activeDjMeta = useMemo(
    () => DJ_SOUNDTRACKS.find((tr) => tr.id === activeDjTrack) || null,
    [activeDjTrack]
  );

  const handleSelectCategory = useCallback(
    (cat: GameCategoryKey) => {
      setActiveCategory(cat);
      if (carouselRef.current) {
        carouselRef.current.scrollLeft = 0;
        floatScrollRef.current = 0;
      }
      if (cat !== 'all' && GAME_CATEGORY_MAP[activeGame] !== cat) {
        const firstInCat = gameMetaList.find((g) => g.category === cat);
        if (firstInCat) {
          setActiveGame(firstInCat.key);
          navigate(localePath(`/play/${GAME_URL_SLUGS[firstInCat.key]}`), { replace: true });
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeGame, localePath, navigate]
  );

  const stepCarousel = useCallback((dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    pauseUntilRef.current = performance.now() + 3200;
    const half = el.scrollWidth / 2;
    const step = 220;
    if (dir === -1 && el.scrollLeft < step && half > 0) {
      el.scrollLeft = el.scrollLeft + half;
      floatScrollRef.current = el.scrollLeft;
    } else if (dir === 1 && half > 0 && el.scrollLeft + step >= half + el.clientWidth) {
      el.scrollLeft = Math.max(0, el.scrollLeft - half);
      floatScrollRef.current = el.scrollLeft;
    }
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }, []);

  const activeGameIndex = Math.max(
    0,
    gameMetaList.findIndex((g) => g.key === activeGame)
  );

  const currentConfig =
    configs.find((c) => c.game_key === activeGame) ||
    DEFAULT_GAME_CONFIGS.find((c) => c.game_key === activeGame) ||
    DEFAULT_GAME_CONFIGS[0];
  const currentRewards = useMemo(
    () => rewards.filter((r) => r.game_key === activeGame).sort((a, b) => a.slot_order - b.slot_order || a.id - b.id),
    [rewards, activeGame]
  );

  const activeWeightSum = useMemo(
    () =>
      currentRewards
        .filter((r) => r.active && (r.stock_total < 0 || r.stock_remaining > 0))
        .reduce((acc, r) => acc + Math.max(1, Number(r.weight || 1)), 0),
    [currentRewards]
  );

  const handlePlayReal = async (gameKey: GameKey, useExtraPoints: boolean, score = 0) => {
    const activeBuffs = computeArmoryBuffs(armoryState);
    const boostedScore = score > 0 ? Math.round(score * activeBuffs.scoreMultiplier) : 0;
    const res = await apiFetch('/api/games/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameKey, useExtraPoints, score: boostedScore }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(d.error || t('Không thể thực hiện lượt chơi.', 'Could not complete play.'));
      return null;
    }

    await Promise.all([loadGamesData(), refreshUser(), refreshGameClaims()]);

    // Credit bonus Tiền ROAR & consume armed 1-run consumables from ROAR Armory
    const resolvedPlayScore = Number(d.score ?? boostedScore ?? 0);
    const bonusCoins = Math.round(
      (120 + Math.min(360, Math.floor(Math.max(0, resolvedPlayScore) / 15))) * activeBuffs.coinMultiplier
    );
    const consumedCount = armoryState.armedConsumables.length;
    updateArmoryState((prev) => {
      const nextConsumables = { ...prev.consumables };
      for (const cid of prev.armedConsumables) {
        if ((nextConsumables[cid] || 0) > 0) {
          nextConsumables[cid] = Math.max(0, (nextConsumables[cid] || 0) - 1);
        }
      }
      return {
        ...prev,
        roarCoins: prev.roarCoins + bonusCoins,
        consumables: nextConsumables,
        armedConsumables: [],
        totalBattlesBoosted: prev.totalBattlesBoosted + 1,
        history: [
          {
            id: `run_${Date.now()}`,
            at: Date.now(),
            labelVi: `Thưởng chiến đấu (${activeBuffs.equippedWeapon.nameVi})`,
            labelEn: `Match Loot (${activeBuffs.equippedWeapon.nameEn})`,
            deltaText: `+${bonusCoins} Tiền ROAR`,
          },
          ...prev.history,
        ].slice(0, 20),
      };
    });

    if (consumedCount > 0 && boostedScore > score) {
      showToast(
        t(
          `Vũ khí & Vật phẩm tăng điểm lên ${boostedScore.toLocaleString()} (×${activeBuffs.scoreMultiplier.toFixed(2)}) · +${bonusCoins} Tiền ROAR!`,
          `Armory boosted score to ${boostedScore.toLocaleString()} (×${activeBuffs.scoreMultiplier.toFixed(2)}) · +${bonusCoins} ROAR Coins!`
        )
      );
    }

    // Record saved play/score progress for ALL games (including instant lucky games)
    const prevProg = gameProgressMap[gameKey];
    void handleSaveGameProgress(gameKey, {
      currentLevel: Math.max(1, prevProg?.current_level || 1),
      maxLevel: Math.max(1, prevProg?.max_level || 1),
      bestScore: Math.max(resolvedPlayScore, prevProg?.best_score || 0),
      incrementPlay: true,
    });

    if (d.won && d.reward) {
      const code = d.promoCode || d.claim?.claim_code || '';
      const resolvedScore = Number(d.score ?? boostedScore ?? 0);
      const delayMs = gameKey === 'wheel' ? 4200 : gameKey === 'fortune' ? 1600 : 250;
      window.setTimeout(() => {
        setShareCopied(false);
        setResultModal({
          isDemo: false,
          reward: d.reward,
          claimCode: code,
          gameKey,
          score: resolvedScore > 0 ? resolvedScore : undefined,
        });
      }, delayMs);
    } else if (!d.won) {
      showToast(
        t(
          `Bạn đạt ${d.score} điểm (cần ${d.minScoreRequired} điểm để nhận quà). +${bonusCoins} Tiền ROAR!`,
          `You scored ${d.score} pts (${d.minScoreRequired} needed to win). +${bonusCoins} ROAR Coins!`
        )
      );
    }
    return d;
  };

  const handleDemoResult = (reward: GameRewardRecord) => {
    const prevProg = gameProgressMap[activeGame];
    void handleSaveGameProgress(activeGame, {
      currentLevel: Math.max(1, prevProg?.current_level || 1),
      maxLevel: Math.max(1, prevProg?.max_level || 1),
      bestScore: Math.max(prevProg?.best_score || 0, 100),
      incrementPlay: true,
    });
    setShareCopied(false);
    setResultModal({
      isDemo: true,
      reward,
      gameKey: activeGame,
    });
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    showToast(t(`Đã sao chép mã: ${code}`, `Copied code: ${code}`));
    window.setTimeout(() => setCopiedCode(''), 2000);
  };

  const handleApplyToCheckout = (code: string) => {
    if (code && typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem('roar_pending_promo', code);
    }
    navigate(localePath('/checkout'));
  };

  const handleAddMatchedProduct = (product: Product) => {
    const firstVar = product.variants?.[0];
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      variantLabel: firstVar?.label || product.moq || '250g',
      unitPriceVnd: firstVar?.priceVnd || product.price_vnd,
      unitPriceUsd: firstVar?.priceUsd || product.price_usd,
      quantity: 1,
      imageKey: product.image_key,
      unit: (product.pricing_tiers?.length || 0) > 0 ? 'kg' : 'unit',
      pricingTiers: product.pricing_tiers,
    });
    showToast(t(`Đã thêm ${product.name_vi} vào giỏ hàng`, `Added ${product.name_en} to cart`));
  };

  const userAvailablePts = user?.points?.available ?? 0;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] pb-24 lg:pb-20">
      {/* Compact Emerald Header + Category Tabs + Auto-Running Filtered Carousel */}
      <section className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Gamepad2 className="w-4 h-4 text-[#C6A667] shrink-0" />
              <h1 className="font-serif text-sm sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                {t('ROAR Play & Win', 'ROAR Play & Win')}
              </h1>
              <span aria-hidden="true" className="text-white/35 text-xs">·</span>
              <span className="text-[11px] font-bold text-[#C6A667] tabular-nums whitespace-nowrap">
                {gameMetaList.length} {t('trò chơi', 'games')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto overflow-x-auto no-scrollbar max-w-full">
              <Link
                to={localePath('/pvp')}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#C6A667] bg-[#C6A667] hover:bg-[#D5B87B] text-[#111A15] text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                title={t('Đấu Trường Trực Tuyến 1v1 (Caro, Connect 4, Cờ Vua 6x6, Quiz)', 'Live 1v1 PvP Arena')}
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Đấu 1v1 Live', 'Live 1v1 PvP')}</span>
              </Link>

              <Link
                to={localePath('/game')}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-emerald-300/40 bg-emerald-950/65 hover:bg-emerald-900/75 text-emerald-100 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                title={t('Mở ROAR Cube 3D · Giải Đấu Tuần', 'Open ROAR Cube 3D · Weekly Tournament')}
              >
                <Box className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                <span className="hidden sm:inline">ROAR Cube 3D</span>
                <span className="sm:hidden">Cube 3D</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  gameSound.tick();
                  setArmoryOpen(true);
                }}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#C6A667]/60 bg-[#C6A667]/15 hover:bg-[#C6A667]/28 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Swords className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                <span className="hidden md:inline">{t('Kho Vũ Khí', 'Armory')}</span>
                <span aria-hidden="true" className="hidden md:inline text-[#C6A667]/50">·</span>
                <span className="font-mono font-extrabold text-[#FDE68A] tabular-nums">
                  {armoryState.roarCoins.toLocaleString()}
                </span>
                <span className="text-[10px] text-[#C6A667] hidden sm:inline">ROAR</span>
              </button>

              <Link
                to={localePath(activeArenaCode ? `/cafe-arena/${activeArenaCode}` : '/cafe-arena')}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Trophy className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                <span>
                  {activeArenaCode
                    ? t(`Phòng QR #${activeArenaCode}`, `Arena #${activeArenaCode}`)
                    : t('Phòng Đấu QR Quán', 'Cafe QR Arena')}
                </span>
              </Link>

              <button
                type="button"
                onClick={handlePickRandomGame}
                title={t('Chọn ngẫu nhiên 1 trò chơi thú vị', 'Pick a random fun game')}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg border border-amber-300/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Dices className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
                <span className="hidden md:inline">{t('Ngẫu nhiên', 'Random')}</span>
              </button>

              <button
                type="button"
                onClick={() => setCatalogOpen((o) => !o)}
                className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  catalogOpen
                    ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">
                  {catalogOpen ? t('Đóng', 'Close') : t('Phân loại', `All ${gameMetaList.length}`)}
                </span>
                <span className="hidden sm:inline">
                  {catalogOpen ? t('Đóng danh mục', 'Close Grid') : t('Phân loại & Tìm nhanh', `Browse All ${gameMetaList.length}`)}
                </span>
              </button>

              {user ? (
                <div className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/10 border border-[#C6A667]/35 inline-flex items-center gap-1.5 shrink-0">
                  <Coins className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                  <span className="font-mono text-xs sm:text-sm font-extrabold text-[#C6A667] tabular-nums whitespace-nowrap">
                    {userAvailablePts.toLocaleString()} {t('điểm', 'pts')}
                  </span>
                </div>
              ) : (
                <Link
                  to={localePath('/account')}
                  className="min-h-[34px] px-2.5 py-1.5 sm:px-3.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{t('Đăng nhập', 'Sign In')}</span>
                  <span className="hidden sm:inline">{t('Đăng nhập nhận quà', 'Sign In to Claim')}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Search Bar + Single-Line Category Filter Row */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            <div className="relative w-full lg:w-56 xl:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#C6A667] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchedGames.length > 0) {
                    e.preventDefault();
                    const topMatch = searchedGames[0];
                    setActiveCategory('all');
                    selectGameFromCarousel(topMatch.key);
                    setGameSearch('');
                    setCatalogOpen(false);
                  } else if (e.key === 'Escape') {
                    setGameSearch('');
                  }
                }}
                placeholder={t(
                  'Tìm tên game (Tiến Lên, Bida...)',
                  'Search games (Chess, Golf...)'
                )}
                aria-label={t('Tìm kiếm tên game', 'Search game name')}
                className="w-full h-8 pl-8 pr-14 rounded-lg bg-[#002818] border border-[#C6A667]/35 focus:border-[#C6A667] focus:outline-none text-xs text-white placeholder:text-white/50 transition-colors"
              />
              {gameSearch && (
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <span className="text-[10px] font-mono font-bold text-[#C6A667] tabular-nums">
                    {searchedGames.length}/{gameMetaList.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGameSearch('')}
                    aria-label={t('Xóa tìm kiếm', 'Clear search')}
                    className="w-5 h-5 rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center lg:justify-between gap-1.5 overflow-x-auto lg:overflow-visible no-scrollbar flex-1 min-w-0">
              {GAME_CATEGORIES.map((cat) => {
                const isCatActive = !normalizedSearch && activeCategory === cat.key;
                const fullLabel = lang === 'en' ? cat.labelEn : cat.labelVi;
                const compactLabel = lang === 'en' ? cat.shortEn : cat.shortVi;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    title={fullLabel}
                    onClick={() => {
                      if (gameSearch) setGameSearch('');
                      handleSelectCategory(cat.key);
                    }}
                    className={`h-8 px-2.5 xl:px-3 rounded-lg text-[11px] xl:text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 lg:flex-1 whitespace-nowrap cursor-pointer transition-colors border ${
                      isCatActive
                        ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A] shadow-sm'
                        : 'bg-black/25 text-white/90 border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{compactLabel}</span>
                    <span className={`font-mono text-[10px] tabular-nums ${isCatActive ? 'text-[#111111]/75' : 'text-[#C6A667]'}`}>
                      {categoryCounts[cat.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Search Results Panel (when typing a game name while full catalog is closed) */}
          {normalizedSearch && !catalogOpen && (
            <div className="p-2.5 sm:p-3 rounded-xl bg-[#002818] border border-[#C6A667]/35 space-y-2 max-h-[48vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                <span className="font-bold text-[#C6A667]">
                  {t(
                    `Kết quả tìm "${gameSearch.trim()}" (${searchedGames.length} trò chơi)`,
                    `Results for "${gameSearch.trim()}" (${searchedGames.length} games)`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setGameSearch('')}
                  className="text-white/70 hover:text-white font-semibold cursor-pointer"
                >
                  {t('Xóa lọc', 'Clear')}
                </button>
              </div>
              {searchedGames.length === 0 ? (
                <div className="py-5 text-center space-y-2">
                  <p className="text-xs text-white/75">
                    {t(
                      `Không tìm thấy trò chơi nào khớp "${gameSearch.trim()}". Thử từ khóa khác như Tiến Lên, Cờ Tướng, Sudoku, Bida, Đào Vàng...`,
                      `No games matched "${gameSearch.trim()}". Try Chess, Sudoku, Billiards, Minesweeper...`
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setGameSearch('')}
                    className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer"
                  >
                    {t(`Xem tất cả ${gameMetaList.length} trò chơi`, `Show all ${gameMetaList.length} games`)}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 sm:gap-2">
                  {searchedGames.map((g) => {
                    const cfg = configs.find((c) => c.game_key === g.key);
                    const fullTitle = cfg
                      ? lang === 'en'
                        ? cfg.title_en
                        : cfg.title_vi
                      : lang === 'en'
                        ? g.shortEn
                        : g.shortVi;
                    const selected = activeGame === g.key;
                    return (
                      <button
                        key={`search-${g.key}`}
                        type="button"
                        onClick={() => {
                          setActiveCategory('all');
                          selectGameFromCarousel(g.key);
                          setGameSearch('');
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                            : 'bg-white/[0.07] hover:bg-white/[0.15] text-white border-white/12'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            selected ? 'bg-[#111111]/12 text-[#111111]' : 'bg-white/10 text-[#C6A667]'
                          }`}
                        >
                          {g.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] font-bold leading-snug truncate">
                            {fullTitle}
                          </span>
                          <span
                            className={`block text-[10px] truncate ${
                              selected ? 'text-[#111111]/75' : 'text-white/60'
                            }`}
                          >
                            {lang === 'en' ? g.tagEn : g.tagVi}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Expandable Compact Categorized Directory (All 74 Games Grid with Quick Tabs & Favorites) */}
          {catalogOpen && (() => {
            const tabFilteredGames = searchedGames.filter((g) => {
              if (catalogFilterTab === 'easy') return STARTER_FRIENDLY_KEYS.has(g.key);
              if (catalogFilterTab === 'new') return Boolean(g.isNew);
              if (catalogFilterTab === 'favorites') return favoriteGames.includes(g.key);
              if (catalogFilterTab === 'played') return Boolean(gameProgressMap[g.key]);
              return true;
            });
            return (
              <div className="p-2.5 sm:p-3.5 rounded-xl bg-[#002818] border border-[#C6A667]/30 space-y-3 max-h-[70vh] overflow-y-auto">
                {/* Quick Lobby Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all' as const, vi: `Tất cả (${searchedGames.length})`, en: `All (${searchedGames.length})` },
                        { id: 'easy' as const, vi: 'Dễ chơi · Nhập môn', en: 'Easy & Starter' },
                        { id: 'new' as const, vi: 'Mới & Hot', en: 'New & Hot' },
                        { id: 'favorites' as const, vi: `Yêu thích ♥ (${favoriteGames.length})`, en: `Favorites ♥ (${favoriteGames.length})` },
                        { id: 'played' as const, vi: `Đã chơi (${Object.keys(gameProgressMap).length})`, en: `Played (${Object.keys(gameProgressMap).length})` },
                      ]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCatalogFilterTab(tab.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          catalogFilterTab === tab.id
                            ? 'bg-[#C6A667] text-[#111111]'
                            : 'bg-white/10 text-white/85 hover:bg-white/15'
                        }`}
                      >
                        {lang === 'en' ? tab.en : tab.vi}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10.5px] text-white/60 hidden sm:inline">
                    {t('Mẹo: Nhấn ♥ để ghim game yêu thích · Nhấn ⛶ trên điện thoại để chơi tràn viền', 'Tip: Tap ♥ to favorite · Tap ⛶ on mobile for full screen')}
                  </span>
                </div>

                {tabFilteredGames.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-xs text-white/75">
                      {catalogFilterTab === 'favorites'
                        ? t('Chưa có game yêu thích nào. Hãy nhấn biểu tượng ♥ ở góc thẻ game để lưu nhanh!', 'No favorites yet. Tap ♥ on any game card to pin it here!')
                        : catalogFilterTab === 'played'
                          ? t('Bạn chưa lưu điểm game nào. Chọn 1 trò chơi bên trên để bắt đầu săn quà!', 'No played games recorded yet. Pick any game above to start!')
                          : t(`Không tìm thấy trò chơi nào khớp "${gameSearch.trim()}".`, `No games matched "${gameSearch.trim()}".`)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setGameSearch('');
                        setCatalogFilterTab('all');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer"
                    >
                      {t('Xem tất cả trò chơi', 'Show all games')}
                    </button>
                  </div>
                ) : (
                  GAME_CATEGORIES.filter((c) => c.key !== 'all').map((cat) => {
                    const items = tabFilteredGames.filter((g) => g.category === cat.key);
                    if (items.length === 0) return null;
                    return (
                      <div key={cat.key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                          <span className="font-bold text-[#C6A667]">
                            {lang === 'en' ? cat.labelEn : cat.labelVi}
                            <span className="font-mono text-white/60 ml-1">({items.length})</span>
                          </span>
                          <span className="text-white/55 hidden sm:inline truncate">
                            {lang === 'en' ? cat.descEn : cat.descVi}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 sm:gap-2">
                          {items.map((g) => {
                            const cfg = configs.find((c) => c.game_key === g.key);
                            const fullTitle = cfg
                              ? lang === 'en'
                                ? cfg.title_en
                                : cfg.title_vi
                              : lang === 'en'
                              ? g.shortEn
                              : g.shortVi;
                            const selected = activeGame === g.key;
                            const isFav = favoriteGames.includes(g.key);
                            return (
                              <div
                                key={g.key}
                                className={`relative rounded-xl border transition-all ${
                                  selected
                                    ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A] shadow-sm'
                                    : 'bg-white/[0.07] hover:bg-white/[0.14] text-white border-white/12'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveCategory(cat.key);
                                    selectGameFromCarousel(g.key);
                                    setCatalogOpen(false);
                                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                                      setIsGameFullscreen(true);
                                    }
                                  }}
                                  className="w-full px-2 pt-3 pb-2.5 flex flex-col items-center justify-center text-center gap-1.5 min-h-[88px] cursor-pointer"
                                >
                                  <span
                                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                      selected
                                        ? 'bg-[#111111]/12 text-[#111111]'
                                        : 'bg-white/10 text-[#C6A667]'
                                    }`}
                                  >
                                    {g.icon}
                                  </span>
                                  <span className="text-[11px] font-bold leading-snug px-0.5 break-words">
                                    {fullTitle}
                                  </span>
                                  {gameProgressMap[g.key] && (
                                    <span
                                      className={`text-[9px] font-mono font-bold tabular-nums ${
                                        selected ? 'text-[#004522]' : 'text-[#C6A667]'
                                      }`}
                                    >
                                      {gameProgressMap[g.key].max_level > 1
                                        ? `Màn ${gameProgressMap[g.key].current_level}`
                                        : gameProgressMap[g.key].best_score > 0
                                        ? `${gameProgressMap[g.key].best_score.toLocaleString()} pts`
                                        : `${Math.max(1, gameProgressMap[g.key].plays_count || 1)} lượt`}
                                    </span>
                                  )}
                                </button>
                                {g.isNew && (
                                  <span
                                    className={`pointer-events-none absolute top-1 left-1.5 text-[8px] font-extrabold uppercase tracking-wide ${
                                      selected ? 'text-[#004522]' : 'text-emerald-300'
                                    }`}
                                  >
                                    {t('Mới', 'New')}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleFavoriteGame(g.key);
                                  }}
                                  aria-label={isFav ? t('Bỏ yêu thích', 'Remove favorite') : t('Yêu thích game này', 'Favorite this game')}
                                  title={isFav ? t('Bỏ yêu thích', 'Remove favorite') : t('Lưu vào Yêu thích', 'Pin to favorites')}
                                  className={`absolute top-0.5 right-0.5 w-6 h-6 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors ${
                                    isFav
                                      ? 'text-rose-400 hover:bg-white/10'
                                      : selected
                                        ? 'text-[#111111]/60 hover:text-[#111111] hover:bg-black/10'
                                        : 'text-white/45 hover:text-rose-300 hover:bg-white/10'
                                  }`}
                                >
                                  <Heart className={`w-3 h-3 ${isFav ? 'fill-current' : ''}`} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })()}

          {/* Compact Single-Row Game Selector Strip (Touch-Snap on Mobile, Smooth Glide on Desktop) */}
          <div
            className="flex items-center gap-1.5 sm:gap-2"
            onMouseEnter={() => {
              isInteractingRef.current = true;
            }}
            onMouseLeave={() => {
              isInteractingRef.current = false;
            }}
            onTouchStart={() => {
              isInteractingRef.current = true;
            }}
            onTouchEnd={() => {
              isInteractingRef.current = false;
              pauseUntilRef.current = performance.now() + 1800;
            }}
            onFocusCapture={() => {
              isInteractingRef.current = true;
            }}
            onBlurCapture={() => {
              isInteractingRef.current = false;
            }}
          >
            {shouldRunCarousel && (
              <button
                type="button"
                onClick={() => stepCarousel(-1)}
                aria-label={t('Trò chơi trước', 'Previous games')}
                className="hidden sm:inline-flex w-8 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A667]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            <div className="relative flex-1 min-w-0">
              {shouldRunCarousel && (
                <>
                  <div className="pointer-events-none hidden sm:block absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[#003D25] to-transparent z-10" />
                  <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-5 bg-gradient-to-l from-[#003D25] to-transparent z-10" />
                </>
              )}

              <div
                ref={carouselRef}
                onScroll={() => {
                  const el = carouselRef.current;
                  if (el && isInteractingRef.current) {
                    floatScrollRef.current = el.scrollLeft;
                  }
                }}
                className={`flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory md:snap-none py-0.5 ${
                  shouldRunCarousel ? 'pr-4' : ''
                }`}
              >
                <div ref={primaryTrackRef} className="inline-flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {filteredGames.map((g) => {
                    const cfg = configs.find((c) => c.game_key === g.key);
                    const fullTitle = cfg
                      ? lang === 'en'
                        ? cfg.title_en
                        : cfg.title_vi
                      : lang === 'en'
                      ? g.shortEn
                      : g.shortVi;
                    const pillLabel = cfg
                      ? (lang === 'en' ? cfg.title_en : cfg.title_vi).split('·')[0].trim()
                      : lang === 'en'
                      ? g.shortEn
                      : g.shortVi;
                    const isSelected = activeGame === g.key;
                    const freeLeft = remainingFreeToday[g.key] ?? 0;
                    return (
                      <button
                        key={`${g.key}-primary`}
                        ref={(node) => {
                          firstTrackRefs.current[g.key] = node;
                        }}
                        type="button"
                        title={fullTitle}
                        onClick={() => selectGameFromCarousel(g.key)}
                        className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg inline-flex items-center gap-1.5 shrink-0 snap-start transition-colors cursor-pointer border whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A667] ${
                          isSelected
                            ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]/90 shadow-sm font-extrabold'
                            : 'bg-white/[0.1] text-white border-white/15 hover:bg-white/[0.18] hover:border-[#C6A667]/50 font-semibold'
                        }`}
                      >
                        <span className={`[&_svg]:w-3.5 [&_svg]:h-3.5 shrink-0 ${isSelected ? 'text-[#111111]' : 'text-[#C6A667]'}`}>
                          {g.icon}
                        </span>
                        <span className="text-[11px] sm:text-xs">{pillLabel}</span>
                        {g.isNew && !isSelected && (
                          <span className="text-[9px] font-extrabold text-emerald-300 uppercase">
                            {t('Mới', 'New')}
                          </span>
                        )}
                        {user && cfg?.active !== 0 && (
                          <span
                            className={`px-1 py-0.5 rounded text-[10px] font-extrabold tabular-nums ${
                              isSelected ? 'bg-[#111111]/15 text-[#111111]' : 'bg-black/30 text-[#C6A667]'
                            }`}
                          >
                            {freeLeft}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {/* Duplicate track only when viewing All Games or when a category overflows viewport */}
                {shouldRunCarousel && (
                  <div aria-hidden="true" className="hidden md:inline-flex items-center gap-2 shrink-0">
                    {filteredGames.map((g) => {
                      const cfg = configs.find((c) => c.game_key === g.key);
                      const fullTitle = cfg
                        ? lang === 'en'
                          ? cfg.title_en
                          : cfg.title_vi
                        : lang === 'en'
                        ? g.shortEn
                        : g.shortVi;
                      const pillLabel = cfg
                        ? (lang === 'en' ? cfg.title_en : cfg.title_vi).split('·')[0].trim()
                        : lang === 'en'
                        ? g.shortEn
                        : g.shortVi;
                      const isSelected = activeGame === g.key;
                      const freeLeft = remainingFreeToday[g.key] ?? 0;
                      return (
                        <button
                          key={`${g.key}-dup`}
                          type="button"
                          tabIndex={-1}
                          title={fullTitle}
                          onClick={() => selectGameFromCarousel(g.key)}
                          className={`h-9 px-3 rounded-lg inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer border whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]/90 shadow-sm font-extrabold'
                              : 'bg-white/[0.1] text-white border-white/15 hover:bg-white/[0.18] hover:border-[#C6A667]/50 font-semibold'
                          }`}
                        >
                          <span className={`[&_svg]:w-3.5 [&_svg]:h-3.5 shrink-0 ${isSelected ? 'text-[#111111]' : 'text-[#C6A667]'}`}>
                            {g.icon}
                          </span>
                          <span className="text-xs">{pillLabel}</span>
                          {g.isNew && !isSelected && (
                            <span className="text-[9px] font-extrabold text-emerald-300 uppercase">
                              {t('Mới', 'New')}
                            </span>
                          )}
                          {user && cfg?.active !== 0 && (
                            <span
                              className={`px-1 py-0.5 rounded text-[10px] font-extrabold tabular-nums ${
                                isSelected ? 'bg-[#111111]/15 text-[#111111]' : 'bg-black/30 text-[#C6A667]'
                              }`}
                            >
                              {freeLeft}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {shouldRunCarousel && (
              <>
                <button
                  type="button"
                  onClick={() => stepCarousel(1)}
                  aria-label={t('Xem thêm trò chơi', 'More games')}
                  className="hidden sm:inline-flex w-8 h-9 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 border border-[#C6A667]/45 text-[#FDE68A] items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A667]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setCarouselPaused((p) => !p)}
                  aria-label={carouselPaused ? t('Chạy tự động thanh game', 'Resume game carousel') : t('Tạm dừng thanh game', 'Pause game carousel')}
                  title={carouselPaused ? t('Tiếp tục chạy', 'Resume') : t('Tạm dừng', 'Pause')}
                  className="hidden md:inline-flex items-center justify-center px-2 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-white/80 shrink-0 cursor-pointer"
                >
                  {carouselPaused ? '▶' : '⏸'}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Unified 22-Game "Tiếp Tục Chơi" (Continue Playing) Saved Progress Bar */}
      {Object.keys(gameProgressMap).length > 0 && (
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 mt-2.5">
          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#C6A667]/35 px-3.5 py-2.5 flex items-center gap-3 overflow-x-auto no-scrollbar shadow-xs">
            <div className="flex items-center gap-1.5 shrink-0 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{t('Tiếp tục chơi (Đã lưu):', 'Continue Playing:')}</span>
            </div>
            <div className="flex items-center gap-2">
              {Object.entries(gameProgressMap)
                .sort((a, b) => (b[1].last_played_at || 0) - (a[1].last_played_at || 0))
                .slice(0, 5)
                .map(([gKey, prog]) => {
                  const meta = gameMetaList.find((m) => m.key === gKey);
                  if (!meta) return null;
                  const cfg = configs.find((c) => c.game_key === gKey);
                  const displayName = cfg
                    ? (lang === 'en' ? cfg.title_en : cfg.title_vi).split('·')[0].trim()
                    : lang === 'en'
                    ? meta.shortEn
                    : meta.shortVi;
                  const isCurrent = activeGame === gKey;
                  const isRecent = lastPlayedGame === gKey;
                  return (
                    <button
                      key={gKey}
                      type="button"
                      onClick={() => selectGameFromCarousel(meta.key)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                        isCurrent
                          ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#0E1512] dark:border-[#C6A667] font-bold'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/12 dark:border-white/12 hover:border-[#C6A667] font-semibold'
                      }`}
                    >
                      <span>{displayName}</span>
                      <span className="font-mono text-[10px] opacity-80 tabular-nums">
                        · {prog.max_level > 1 || prog.current_level > 1 ? `Màn ${prog.current_level}` : `${prog.best_score || prog.plays_count || 1}đ`}
                        {isRecent && !isCurrent ? ' ▸' : ''}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Main Play Arena + Live Prize Pool & Wallet */}
      <div
        className={`mx-auto px-2 sm:px-6 lg:px-8 mt-2.5 sm:mt-4 grid grid-cols-1 gap-3 sm:gap-5 items-start transition-all ${
          isWideStage ? 'max-w-[1440px] lg:grid-cols-1' : 'max-w-7xl lg:grid-cols-[minmax(0,1.72fr)_minmax(0,0.95fr)]'
        }`}
      >
        {/* Left Column: Active Game Arena + Daily Check-in */}
        <div className="space-y-3 sm:space-y-4 min-w-0 w-full">
          <div
            className={
              isGameFullscreen
                ? 'fixed inset-0 z-[85] h-[100dvh] w-screen bg-[#0D1612] text-[#F8F5EF] flex flex-col overflow-hidden rounded-none border-0 p-0'
                : 'rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-1.5 sm:p-3 shadow-sm w-full min-w-0 overflow-hidden'
            }
          >
            <div
              className={
                isGameFullscreen
                  ? 'shrink-0 pt-safe px-2.5 pb-1.5 border-b border-white/10 bg-[#0B120F]/95 backdrop-blur-md space-y-1 min-w-0'
                  : 'mb-2 pb-2 border-b border-[#202020]/10 dark:border-white/10 space-y-1 min-w-0'
              }
            >
              {/* Row 1: Single-line Title + Ultra-compact Icon Controls */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {isGameFullscreen && (
                    <div className="inline-flex items-center gap-0.5 shrink-0 mr-0.5">
                      <button
                        type="button"
                        onClick={() => handleStepActiveGame(-1)}
                        aria-label={t('Game trước', 'Previous game')}
                        title={t('Đổi game trước', 'Previous game')}
                        className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepActiveGame(1)}
                        aria-label={t('Game tiếp theo', 'Next game')}
                        title={t('Đổi game tiếp theo', 'Next game')}
                        className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <h2
                    title={lang === 'en' ? currentConfig.title_en : currentConfig.title_vi}
                    className={`font-serif text-[14px] sm:text-[15px] font-bold leading-tight truncate ${
                      isGameFullscreen ? 'text-[#F8F5EF]' : 'text-[#111111] dark:text-[#F8F5EF]'
                    }`}
                  >
                    {lang === 'en' ? currentConfig.title_en : currentConfig.title_vi}
                  </h2>
                  {currentConfig.active === 0 ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold whitespace-nowrap shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      <span>{t('Bảo trì', 'Off')}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold text-[#8C6D32] dark:text-[#C6A667] tabular-nums whitespace-nowrap shrink-0">
                      {activeGameIndex + 1}/{gameMetaList.length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {startedGameSession === activeGame && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          gameSound.tick();
                          toggleGamePause();
                        }}
                        title={
                          gamePaused
                            ? t('Tiếp tục chơi (Phím P)', 'Resume Game (Key P)')
                            : t('Tạm dừng trò chơi khi bận việc (Phím P)', 'Pause game anytime (Key P)')
                        }
                        aria-label={gamePaused ? t('Tiếp tục chơi', 'Resume game') : t('Tạm dừng', 'Pause game')}
                        className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                          gamePaused
                            ? 'bg-amber-400 text-[#111111] border-amber-300 shadow-sm animate-pulse'
                            : isGameFullscreen
                              ? 'border-amber-300/45 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                              : 'border-[#00552B]/30 dark:border-[#C6A667]/45 bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#FDE68A] hover:bg-[#00552B]/20'
                        }`}
                      >
                        {gamePaused ? (
                          <Play className="w-3 h-3 fill-current shrink-0" />
                        ) : (
                          <Pause className="w-3 h-3 shrink-0" />
                        )}
                        <span className="hidden sm:inline">
                          {gamePaused ? t('Tiếp tục', 'Resume') : t('Tạm dừng', 'Pause')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          gameSound.tick();
                          resetGamePauseState();
                          setGameResetNonce((n) => n + 1);
                        }}
                        title={t('Chơi lại ván mới ngay', 'Instant restart game')}
                        aria-label={t('Chơi lại', 'Restart game')}
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-md border transition-colors cursor-pointer ${
                          isGameFullscreen
                            ? 'border-white/15 bg-white/5 text-white/85 hover:border-[#C6A667] hover:text-[#FDE68A]'
                            : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={bookmarkSaving}
                    onClick={handleToggleBookmarkGame}
                    title={
                      bookmarkedGameKeys.includes(activeGame)
                        ? t('Đã lưu vào Tài khoản Thành viên (nhấn để bỏ ghim)', 'Saved to Member Account (click to unpin)')
                        : t('Lưu game này vào Tài khoản để tìm & chơi tiếp', 'Save game to Member Account to resume later')
                    }
                    aria-label={t('Lưu game vào tài khoản', 'Save game to account')}
                    className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                      bookmarkedGameKeys.includes(activeGame)
                        ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#8C6D32] dark:text-[#FDE68A]'
                        : isGameFullscreen
                          ? 'border-white/15 bg-white/5 text-white/85 hover:border-[#C6A667]'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                    }`}
                  >
                    {bookmarkedGameKeys.includes(activeGame) ? (
                      <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="hidden lg:inline">
                      {bookmarkedGameKeys.includes(activeGame) ? t('Đã lưu', 'Saved') : t('Lưu game', 'Save')}
                    </span>
                  </button>
                  {user && (
                    <Link
                      to={localePath('/account?tab=recipes_games')}
                      title={t('Mở Kho Games đã chơi & Công thức đã lưu trong Tài khoản', 'Open saved games & recipes in your Account')}
                      className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isGameFullscreen
                          ? 'border-white/15 bg-white/5 text-white/85 hover:border-[#C6A667]'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                      }`}
                    >
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
                      <span className="hidden xl:inline">{t('Kho đã chơi', 'My Games')}</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleGlobalSfx}
                    title={sfxMuted ? t('Bật âm thanh Studio', 'Unmute Studio SFX') : t('Tắt tiếng', 'Mute SFX')}
                    aria-label={sfxMuted ? t('Bật âm thanh', 'Unmute audio') : t('Tắt âm thanh', 'Mute audio')}
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-md border transition-colors cursor-pointer ${
                      sfxMuted
                        ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                        : isGameFullscreen
                          ? 'border-white/15 bg-white/5 text-[#C6A667] hover:border-[#C6A667]'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                    }`}
                  >
                    {sfxMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGlobalLofi}
                    title={
                      anyMusicPlaying
                        ? t('Đang phát nhạc Game · Nhấn để dừng', 'Playing Game Music · Click to stop')
                        : t('Bật nhạc chủ đề riêng của game này', 'Play this game exclusive theme')
                    }
                    aria-label={t('Bật/tắt nhạc game', 'Toggle game soundtrack')}
                    className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      anyMusicPlaying
                        ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#8C6D32] dark:text-[#FDE68A]'
                        : isGameFullscreen
                          ? 'border-white/15 bg-white/5 text-white/80 hover:border-[#C6A667]'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                    }`}
                  >
                    <LiveAudioEqBars
                      active={anyMusicPlaying}
                      accent={
                        audioMode === 'game_theme' && themeMusicPlaying
                          ? activeThemeSpec.accent
                          : activeDjMeta?.accent || '#C6A667'
                      }
                    />
                    <span className="hidden md:inline">
                      {audioMode === 'game_theme' && themeMusicPlaying
                        ? t('Nhạc Riêng', 'Theme')
                        : activeDjMeta
                          ? activeDjMeta.nameVi.split(' ')[0]
                          : t('Nhạc', 'Music')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      gameSound.tick();
                      setStudioDeckOpen((v) => !v);
                    }}
                    title={t('Mở Bảng Âm Thanh Hi-Fi, 74 Nhạc Riêng + 8 Kênh DJ & Đồ Họa VFX', 'Open Hi-Fi Studio Audio, 74 Game Themes + 8 DJ Tracks & VFX Deck')}
                    aria-label={t('Âm thanh Hi-Fi & Đồ họa VFX', 'Hi-Fi Audio & VFX Studio')}
                    className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      studioDeckOpen
                        ? 'bg-[#00552B] text-[#FDE68A] border-[#C6A667]'
                        : isGameFullscreen
                          ? 'border-[#C6A667]/45 bg-[#C6A667]/15 text-[#FDE68A] hover:bg-[#C6A667]/25'
                          : 'border-[#00552B]/30 dark:border-[#C6A667]/40 bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#FDE68A] hover:bg-[#00552B]/20'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span className="hidden sm:inline">
                      {graphicsMode === 'ultra' ? 'Hi-Fi · HD+' : 'Hi-Fi · FX'}
                    </span>
                  </button>

                  {!isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyGameLink(
                          activeGame,
                          lang === 'en' ? currentConfig.title_en : currentConfig.title_vi
                        )
                      }
                      title={t('Sao chép liên kết game', 'Copy game link')}
                      aria-label={t('Sao chép liên kết game', 'Copy game link')}
                      className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] text-[#202020] dark:text-[#F1EFEA] transition-colors cursor-pointer"
                    >
                      {copiedGameKey === activeGame ? (
                        <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#7CE0A8]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      )}
                    </button>
                  )}

                  {!isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() => setDuelComposerOpen((open) => !open)}
                      title={t('Tạo kèo thách đấu 1v1', 'Create 1v1 Duel')}
                      className={`inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        duelComposerOpen
                          ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                          : 'border-[#C6A667]/45 bg-[#C6A667]/12 text-[#8C6D32] dark:text-[#FDE68A] hover:bg-[#C6A667]/22'
                      }`}
                    >
                      <Swords className="w-3 h-3 shrink-0" />
                      <span>1v1</span>
                    </button>
                  )}

                  {isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        gameSound.tick();
                        setArmoryOpen(true);
                      }}
                      title={t('Kho Trang Bị', 'Armory')}
                      className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-[#C6A667]/45 bg-[#003D25] text-[#FDE68A] text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="w-3 h-3 text-[#C6A667]" />
                      <span>×{armoryBuffs.scoreMultiplier.toFixed(1)}</span>
                    </button>
                  )}

                  {!isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() => toggleFavoriteGame(activeGame)}
                      title={favoriteGames.includes(activeGame) ? t('Bỏ yêu thích', 'Remove favorite') : t('Lưu vào Yêu thích', 'Save to favorites')}
                      aria-label={t('Yêu thích game', 'Favorite game')}
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-md border transition-colors cursor-pointer ${
                        favoriteGames.includes(activeGame)
                          ? 'border-rose-400/50 bg-rose-500/15 text-rose-500 dark:text-rose-400'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/60 dark:text-white/60 hover:text-rose-400'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${favoriteGames.includes(activeGame) ? 'fill-current' : ''}`} />
                    </button>
                  )}

                  {!isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        gameSound.tick();
                        setIsWideStage((v) => !v);
                      }}
                      title={isWideStage ? t('Thu gọn khung chơi', 'Standard layout') : t('Mở rộng sân khấu màn hình lớn', 'Expand wide desktop stage')}
                      aria-label={t('Mở rộng sân khấu', 'Toggle wide stage')}
                      className={`hidden lg:inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isWideStage
                          ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                          : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667] hover:border-[#C6A667]'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5 shrink-0" />
                      <span>{isWideStage ? t('Gọn', 'Std') : t('Rạp rộng', 'Wide')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      gameSound.tick();
                      setIsGameFullscreen((v) => !v);
                    }}
                    title={isGameFullscreen ? t('Thoát toàn màn hình', 'Exit fullscreen') : t('Chơi toàn màn hình (Tràn viền)', 'Play edge-to-edge fullscreen')}
                    aria-label={isGameFullscreen ? t('Thoát toàn màn hình', 'Exit fullscreen') : t('Chơi toàn màn hình', 'Play fullscreen')}
                    className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isGameFullscreen
                        ? 'border-red-400/45 bg-red-500/20 text-red-200 hover:bg-red-500/30'
                        : 'border-[#00552B]/35 dark:border-[#C6A667]/45 bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#FDE68A] hover:bg-[#00552B]/20'
                    }`}
                  >
                    {isGameFullscreen ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('Thoát', 'Exit')}</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('Full', 'Full')}</span>
                      </>
                    )}
                  </button>

                  {!isGameFullscreen && (
                    <button
                      type="button"
                      onClick={() =>
                        handleShareGameLink(
                          activeGame,
                          lang === 'en' ? currentConfig.title_en : currentConfig.title_vi,
                          lang === 'en' ? currentConfig.subtitle_en : currentConfig.subtitle_vi
                        )
                      }
                      title={t('Chia sẻ trò chơi', 'Share game')}
                      aria-label={t('Chia sẻ trò chơi', 'Share game')}
                      className="inline-flex items-center justify-center w-7 h-7 sm:w-auto sm:px-2 sm:gap-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden md:inline">{t('Chia sẻ', 'Share')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Live Session Milestone Strip + Compact Armory Loadout Trigger */}
              {!isGameFullscreen && (
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 text-[11px] pt-0.5">
                  <div className="flex items-center gap-2 min-w-0 flex-1 text-[#202020]/70 dark:text-[#F1EFEA]/70 overflow-x-auto no-scrollbar">
                    <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap tabular-nums">
                      <Flame className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>
                        {t(`Hôm nay: ${sessionPlaysToday} lượt`, `Today: ${sessionPlaysToday} plays`)}
                      </span>
                    </span>
                    <span aria-hidden="true" className="opacity-35">·</span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="text-[10.5px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {t(`Mốc +50 Xu: ${sessionPlaysToday % 3}/3`, `+50 Coins: ${sessionPlaysToday % 3}/3`)}
                      </span>
                      <span className="w-12 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden inline-block">
                        <span
                          className="block h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300"
                          style={{ width: `${Math.round(((sessionPlaysToday % 3) / 3) * 100)}%` }}
                        />
                      </span>
                    </span>
                    <span aria-hidden="true" className="hidden xl:inline opacity-35">·</span>
                    <span className="hidden xl:inline text-[10px] opacity-60 whitespace-nowrap">
                      {t('Phím tắt: P Tạm dừng · F Toàn màn hình · M Tắt tiếng', 'Keys: P Pause · F Fullscreen · M Mute')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      gameSound.tick();
                      setArmoryOpen(true);
                    }}
                    title={t('Mở Kho Vũ Khí, Giáp & Cửa Hàng Vật Phẩm ROAR', 'Open ROAR Armory & Item Shop')}
                    className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-1.5 px-2 py-0.5 rounded-md bg-[#003D25]/90 hover:bg-[#00552B] text-[#FDE68A] border border-[#C6A667]/40 text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <Swords className="w-3 h-3 text-[#C6A667] shrink-0" />
                      <span className="truncate max-w-[140px]">
                        {lang === 'en' ? armoryBuffs.equippedWeapon.nameEn : armoryBuffs.equippedWeapon.nameVi}
                      </span>
                      <span className="text-[#C6A667]/60">·</span>
                      <span className="font-mono font-bold text-[#7CE0A8] tabular-nums">
                        ×{armoryBuffs.scoreMultiplier.toFixed(2)}
                      </span>
                      {armoryState.armedConsumables.length > 0 && (
                        <span className="text-amber-300 font-bold">
                          +{armoryState.armedConsumables.length}
                        </span>
                      )}
                    </span>
                    <span className="text-[#C6A667] font-bold pl-1 border-l border-[#C6A667]/30">
                      {t('Trang bị', 'Armory')}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Cross-Game ROAR Arcade Mastery, RPG Rank & Daily Quests Bar */}
            {!isGameFullscreen && (
              <RoarArcadeMasteryBar
                lang={lang}
                activeGameKey={activeGame}
                state={arcadeMastery}
                lastXpToast={arcadeXpToast}
                onClaimMission={handleClaimArcadeMission}
              />
            )}

            {/* 4-Difficulty × 10-Stage Campaign Arena Bar */}
            <GameCampaignArenaBar
              lang={lang}
              compactFullscreen={isGameFullscreen}
              campaign={campaignRecord}
              onSelectDifficulty={handleSelectCampaignDifficulty}
              onSelectStage={handleSelectCampaignStage}
            />

            {/* Expandable ROAR Hi-Fi Studio Audio, 74 Exclusive Game Themes + 8 Pumping DJ Tracks & Ultra HD+ VFX Deck */}
            {studioDeckOpen && (
              <div className="mb-2.5 p-3 rounded-xl bg-[#071B13] text-[#F8F5EF] border border-[#C6A667]/45 shadow-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#C6A667]/20 border border-[#C6A667]/50 text-[#FDE68A] flex items-center justify-center">
                      <Music className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#FDE68A]">
                        {t('ROAR Hi-Fi Studio Audio & Đồ Họa Ultra HD+ VFX', 'ROAR Hi-Fi Studio Audio & Ultra HD+ VFX Deck')}
                      </div>
                      <div className="text-[10.5px] text-white/65">
                        {t(
                          '74 nhạc chủ đề riêng từng game + 8 kênh DJ chung · Chống chồng nhạc · Sét & ánh sáng đồng bộ nhịp',
                          '74 bespoke game themes + 8 shared DJ channels · Zero audio overlap · Beat-synced VFX'
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (sfxMuted) {
                          gameSound.setMuted(false);
                          roarGameThemeMusic.setMuted(false);
                          setSfxMuted(false);
                        }
                        gameSound.triggerEpicShowcase();
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#C6A667] hover:bg-[#d8ba7c] text-[#111111] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Zap className="w-3 h-3" />
                      <span>{t('Thử VFX Hoành Tráng', 'Test Epic VFX')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioDeckOpen(false)}
                      aria-label={t('Đóng bảng Studio', 'Close Studio Deck')}
                      className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white/80 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Section 1: Exclusive Signature Theme for THIS Game (1/74) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-emerald-300">
                      {t('Nhạc Chính Độc Quyền Của Game Này (1/74)', 'Exclusive Theme For This Game (1/74)')}
                    </span>
                    <span className="font-mono text-[10px] text-white/65">
                      {isBossStage
                        ? t('Boss Mode: +BPM & Synth Arpeggio', 'Boss Mode: +BPM & Arpeggio')
                        : `${Math.round(activeThemeSpec.bpm * (1 + currentDiffMeta.bpmBoost))} BPM`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleActivateGameTheme}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      audioMode === 'game_theme' && themeMusicPlaying
                        ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-sm'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white/90'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: activeThemeSpec.accent }}
                        />
                        <span className="text-xs font-extrabold truncate">
                          {lang === 'en' ? activeThemeSpec.titleEn : activeThemeSpec.titleVi}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-black/35 text-[9.5px] font-bold text-[#FDE68A] whitespace-nowrap">
                          {activeThemeSpec.genre}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-white/65 mt-0.5 truncate">
                        {t(
                          'Tự động tăng tốc theo cấp độ & bật cao trào Arpeggio ở Vòng Boss 5 & 10',
                          'Dynamically scales tempo with difficulty & unlocks Boss Arpeggio on Stages 5 & 10'
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <span className="font-mono text-[10.5px] font-extrabold text-[#C6A667] tabular-nums">
                        {Math.round(activeThemeSpec.bpm * (1 + currentDiffMeta.bpmBoost + (isBossStage ? 0.04 : 0)))} BPM
                      </span>
                      {audioMode === 'game_theme' && themeMusicPlaying ? (
                        <LiveAudioEqBars active accent={activeThemeSpec.accent} />
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-[#C6A667] text-[#111111] text-[10px] font-extrabold">
                          {t('Phát', 'Play')}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Section 2: 8 Shared Multi-Genre ROAR DJ Channels */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[#C6A667]">
                      {t('Nhạc Chung ROAR DJ (8 Kênh Sôi Động)', 'Shared ROAR DJ Soundtracks (8 Channels)')}
                    </span>
                    {anyMusicPlaying && (
                      <button
                        type="button"
                        onClick={() => {
                          roarGameThemeMusic.stopTheme();
                          gameSound.stopAllBgm();
                          setThemeMusicPlaying(false);
                          setActiveDjTrack(null);
                          setLofiOn(false);
                        }}
                        className="text-red-300 hover:text-red-200 font-semibold cursor-pointer"
                      >
                        {t('Tắt nhạc', 'Stop Music')}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-1.5">
                    {DJ_SOUNDTRACKS.map((tr) => {
                      const isPlaying = audioMode === 'dj' && activeDjTrack === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => handleSelectDjTrack(tr.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isPlaying
                              ? 'bg-[#C6A667]/20 border-[#C6A667] text-white shadow-sm'
                              : 'bg-white/[0.05] hover:bg-white/[0.11] border-white/10 text-white/85'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: tr.accent }}
                              />
                              <span className="text-[11px] font-bold truncate">
                                {lang === 'en' ? tr.nameEn : tr.nameVi}
                              </span>
                            </div>
                            <div className="text-[10px] text-white/60 truncate mt-0.5">
                              {lang === 'en' ? tr.vibeEn : tr.vibeVi}
                            </div>
                          </div>
                          <div className="shrink-0 flex flex-col items-end gap-0.5">
                            <span className="font-mono text-[9.5px] font-bold text-[#C6A667] tabular-nums">
                              {tr.bpm} BPM
                            </span>
                            {isPlaying && <LiveAudioEqBars active accent={tr.accent} />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hi-Fi Mastering, Haptics & Graphics Quality Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 pt-1.5 border-t border-white/10 text-[11px]">
                  <div className="flex items-center justify-between gap-2 bg-white/[0.05] rounded-lg px-2.5 py-1.5 border border-white/10">
                    <div>
                      <div className="font-bold text-white">{t('Hi-Fi Bass + 3D Hall', 'Hi-Fi Bass + 3D Hall')}</div>
                      <div className="text-[10px] text-white/60">{t('Âm thanh vòm sắc nét', 'Studio EQ & depth')}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleHifiMode}
                      className={`px-2.5 py-1 rounded-md font-extrabold text-[10.5px] cursor-pointer transition-colors ${
                        hifiBoostOn
                          ? 'bg-emerald-500 text-[#04170F]'
                          : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {hifiBoostOn ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white/[0.05] rounded-lg px-2.5 py-1.5 border border-white/10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Vibrate className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{t('Rung xúc giác', 'Haptics')}</div>
                        <div className="text-[10px] text-white/60 truncate">{t('Rung khi Combo & Thắng', 'Mobile hit rumble')}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleHaptics}
                      className={`px-2.5 py-1 rounded-md font-extrabold text-[10.5px] cursor-pointer transition-colors shrink-0 ${
                        hapticsOn
                          ? 'bg-emerald-500 text-[#04170F]'
                          : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {hapticsOn ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white/[0.05] rounded-lg px-2.5 py-1.5 border border-white/10">
                    <span className="font-bold text-white whitespace-nowrap">
                      {t('Âm lượng', 'Volume')} {audioVolume}%
                    </span>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      step={5}
                      value={audioVolume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label={t('Âm lượng tổng', 'Master volume')}
                      className="w-24 accent-[#C6A667] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-1.5 bg-white/[0.05] rounded-lg px-2.5 py-1.5 border border-white/10">
                    <span className="font-bold text-white whitespace-nowrap">{t('Đồ họa VFX', 'VFX')}</span>
                    <div className="inline-flex items-center gap-1">
                      {(
                        [
                          { id: 'ultra' as const, vi: 'Ultra HD+', en: 'Ultra+' },
                          { id: 'balanced' as const, vi: 'Chuẩn', en: 'Std' },
                          { id: 'minimal' as const, vi: 'Tắt', en: 'Off' },
                        ]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => {
                            gameSound.tick();
                            setGraphicsMode(mode.id);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                            graphicsMode === mode.id
                              ? 'bg-[#C6A667] text-[#111111]'
                              : 'bg-white/10 text-white/70 hover:text-white'
                          }`}
                        >
                          {lang === 'en' ? mode.en : mode.vi}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div
              ref={stageContainerRef}
              className={`roar-stage-hd ${graphicsMode === 'ultra' ? 'roar-stage-ultra' : ''} ${
                isBossStage ? 'roar-boss-stage-aura' : ''
              } ${
                isGameFullscreen
                  ? 'relative flex-1 min-h-0 w-full overflow-y-auto overscroll-contain px-1 sm:px-4 lg:px-6 pt-1 pb-safe flex flex-col justify-start lg:justify-center items-center'
                  : `relative min-w-0 rounded-xl transition-all ${
                      graphicsMode === 'ultra'
                        ? 'p-1 sm:p-1.5 bg-gradient-to-b from-[#071D14] via-[#0B241A] to-[#071811] border border-[#C6A667]/35 shadow-[0_12px_36px_-14px_rgba(0,85,43,0.55),inset_0_1px_0_rgba(253,230,138,0.22)]'
                        : ''
                    }`
              }`}
            >
            {graphicsMode === 'ultra' && !isGameFullscreen && (
              <>
                <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#C6A667]/80 rounded-tl-xl z-20" />
                <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#C6A667]/80 rounded-tr-xl z-20" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#C6A667]/80 rounded-bl-xl z-20" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#C6A667]/80 rounded-br-xl z-20" />
              </>
            )}

            <RoarStageVfxOverlay
              quality={graphicsMode}
              musicActive={anyMusicPlaying}
              accentColor={
                audioMode === 'game_theme' && themeMusicPlaying
                  ? activeThemeSpec.accent
                  : activeDjMeta?.accent || activeThemeSpec.accent || '#C6A667'
              }
              containerRef={stageContainerRef}
              bossMode={isBossStage}
            />

            {/* Universal Pause Overlay across all 74 games */}
            {gamePaused && startedGameSession === activeGame && (
              <div
                className="absolute inset-0 z-40 rounded-xl bg-[#05120D]/82 backdrop-blur-md flex items-center justify-center p-4"
                role="dialog"
                aria-modal="true"
                aria-label={t('Trò chơi đang tạm dừng', 'Game Paused')}
              >
                <div className="w-full max-w-xs rounded-2xl bg-gradient-to-b from-[#0A251B] to-[#061710] border border-[#C6A667]/55 p-5 text-center text-[#F8F5EF] shadow-2xl space-y-3.5">
                  <div className="w-11 h-11 mx-auto rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-300 flex items-center justify-center">
                    <Pause className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-extrabold text-white">
                      {t('Đang Tạm Dừng', 'Game Paused')}
                    </h3>
                    <p className="text-[11px] text-white/65 mt-0.5">
                      {lang === 'en' ? currentStageMeta.titleEn : currentStageMeta.titleVi} ·{' '}
                      {lang === 'en' ? currentDiffMeta.labelEn : currentDiffMeta.labelVi}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        gameSound.tick();
                        setGamePaused(false);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{t('Tiếp tục chơi', 'Resume Game')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        gameSound.tick();
                        resetGamePauseState();
                        setGameResetNonce((n) => n + 1);
                      }}
                      className="w-full py-2 px-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('Chơi lại ván mới', 'Restart Match')}</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleToggleGlobalSfx}
                        className="py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white/90 font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {sfxMuted ? <VolumeX className="w-3.5 h-3.5 text-red-300" /> : <Volume2 className="w-3.5 h-3.5 text-[#C6A667]" />}
                        <span>{sfxMuted ? t('Đã tắt', 'Muted') : t('Âm thanh', 'Audio')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          gameSound.tick();
                          resetGamePauseState();
                          setStartedGameSession(null);
                        }}
                        className="py-2 px-3 rounded-xl bg-red-500/18 hover:bg-red-500/28 border border-red-400/35 text-red-200 font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t('Thoát game', 'Exit')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!isGameFullscreen && (
              <GameDuelChallengeBanner
                activeGame={activeGame}
                gameTitle={lang === 'en' ? currentConfig.title_en : currentConfig.title_vi}
                myBestScore={gameProgressMap[activeGame]?.best_score || 0}
                incomingDuel={incomingDuel}
                onDismissDuel={() => setDuelDismissed(true)}
                composerOpen={duelComposerOpen}
                onCloseComposer={() => setDuelComposerOpen(false)}
              />
            )}

            <div
              key={`${activeGame}-${gameResetNonce}`}
              className={`relative z-10 touch-manipulation overscroll-none ${
                isGameFullscreen
                  ? 'w-full max-w-none flex-1 flex flex-col justify-center [&>div]:!max-w-none sm:[&>div]:!max-w-[1280px] [&>div]:w-full [&>div]:mx-auto [&_.max-w-md]:!max-w-none sm:[&_.max-w-md]:!max-w-4xl [&_.max-w-lg]:!max-w-none sm:[&_.max-w-lg]:!max-w-5xl [&_.max-w-xl]:!max-w-none sm:[&_.max-w-xl]:!max-w-6xl [&_.max-w-2xl]:!max-w-none sm:[&_.max-w-2xl]:!max-w-[1280px] [&_canvas]:max-h-[calc(100dvh-148px-var(--roar-safe-top)-var(--roar-safe-bottom))] [&_canvas]:w-full sm:[&_canvas]:w-auto [&_canvas]:max-w-full'
                  : isWideStage
                    ? 'w-full [&>div]:!max-w-[1060px] [&>div]:w-full [&>div]:mx-auto'
                    : ''
              }`}
            >
            <GameStageErrorBoundary gameKey={`${activeGame}-${gameResetNonce}`} lang={lang}>
            <React.Suspense
              fallback={
                <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  <div className="w-7 h-7 rounded-full border-2 border-[#00552B]/25 border-t-[#00552B] dark:border-[#C6A667]/25 dark:border-t-[#C6A667] animate-spin" />
                  <span className="font-mono">{t('Đang nạp sảnh game ROAR...', 'Loading ROAR game arena...')}</span>
                </div>
              }
            >
            {currentConfig.active === 0 ? (
              <div className="py-12 text-center text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
                {t(
                  'Trò chơi này đang được cập nhật phần thưởng mới từ Admin. Vui lòng thử các trò chơi khác nhé!',
                  'This mini-game is currently being updated with fresh rewards. Please try another game!'
                )}
              </div>
            ) : startedGameSession !== activeGame ? (
              (() => {
                const activeMeta = gameMetaList.find((g) => g.key === activeGame);
                const freeLeft = remainingFreeToday[activeGame] ?? 0;
                const bestScore = gameProgressMap[activeGame]?.best_score || 0;
                const activeTitle = lang === 'en' ? currentConfig.title_en : currentConfig.title_vi;
                const activeDesc =
                  (lang === 'en' ? currentConfig.subtitle_en : currentConfig.subtitle_vi) ||
                  (activeMeta ? (lang === 'en' ? activeMeta.tagEn : activeMeta.tagVi) : '');
                return (
                  <div className="relative overflow-hidden rounded-xl bg-gradient-to-b from-[#071F16] via-[#0B2A1E] to-[#061710] border border-[#C6A667]/35 px-4 py-5 sm:px-6 sm:py-7 text-center text-[#F8F5EF] min-h-[250px] sm:min-h-[300px] flex flex-col items-center justify-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(198,166,103,0.18),transparent_58%)]"
                    />
                    <div className="relative z-10 w-full max-w-md mx-auto flex flex-col items-center">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/45 text-[#C6A667] flex items-center justify-center shadow-[0_0_22px_rgba(198,166,103,0.22)] mb-2.5">
                        <span className="scale-110">{activeMeta?.icon || <Gamepad2 className="w-5 h-5" />}</span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-serif font-bold text-white leading-tight">
                        {activeTitle}
                      </h3>

                      {activeDesc && (
                        <p className="mt-1.5 text-xs text-[#F8F5EF]/80 leading-snug max-w-sm line-clamp-2">
                          {activeDesc}
                        </p>
                      )}

                      <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/8 border border-white/15 text-[10.5px] text-[#FDE68A]">
                        <Music className="w-3 h-3 shrink-0" style={{ color: activeThemeSpec.accent }} />
                        <span className="truncate max-w-[230px]">
                          {lang === 'en' ? activeThemeSpec.titleEn : activeThemeSpec.titleVi} · {activeThemeSpec.bpm} BPM
                        </span>
                      </div>

                      <div className="mt-3.5 w-full grid grid-cols-3 gap-2 border-y border-white/10 py-2 text-center">
                        <div>
                          <div className="text-[10px] text-white/55">
                            {t('Lượt miễn phí', 'Free Today')}
                          </div>
                          <div className="text-sm font-extrabold text-[#C6A667] tabular-nums">
                            {freeLeft}
                          </div>
                        </div>
                        <div className="border-x border-white/10">
                          <div className="text-[10px] text-white/55">
                            {t('Kỷ lục', 'Best')}
                          </div>
                          <div className="text-sm font-extrabold text-white tabular-nums">
                            {bestScore > 0 ? bestScore.toLocaleString('vi-VN') : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-white/55">
                            {t('Vòng đấu', 'Stage')}
                          </div>
                          <div className="text-xs font-extrabold text-emerald-300 truncate px-1">
                            {isBossStage
                              ? t(`Vòng ${currentCampaignStage} · BOSS`, `Stage ${currentCampaignStage} · BOSS`)
                              : t(`Vòng ${currentCampaignStage}/10`, `Stage ${currentCampaignStage}/10`)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 w-full">
                        <button
                          type="button"
                          onClick={() => {
                            ensureLoudspeakerAudioSession(true);
                            resetGamePauseState();
                            gameSound.dojoGong();
                            gameSound.emitVfx(
                              isBossStage ? 'boss' : 'combo',
                              isBossStage ? 1.35 : 1.15,
                              isBossStage ? '#EF4444' : activeThemeSpec.accent,
                              isBossStage ? 'BOSS STAGE!' : `VÒNG ${currentCampaignStage}!`
                            );
                            if (!sfxMuted && audioMode === 'game_theme') {
                              roarGameThemeMusic.startTheme(activeGame, {
                                difficultyBoost: currentDiffMeta.bpmBoost,
                                bossMode: isBossStage,
                              });
                              setThemeMusicPlaying(true);
                            }
                            setStartedGameSession(activeGame);
                          }}
                          className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] active:scale-[0.98] text-[#111111] font-extrabold text-sm shadow-[0_8px_22px_-6px_rgba(198,166,103,0.55)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>{t('Bắt đầu chơi ngay', 'Start Game Now')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (anyMusicPlaying) {
                              setStudioDeckOpen(true);
                            } else {
                              handleActivateGameTheme();
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          <Music className="w-3.5 h-3.5 text-[#C6A667]" />
                          <span>
                            {anyMusicPlaying
                              ? t('Đổi nhạc Studio', 'Studio Audio')
                              : t('Bật nhạc riêng', 'Play Theme')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePickRandomGame}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-[#FDE68A] transition-colors cursor-pointer"
                        >
                          <Dices className="w-3.5 h-3.5 text-[#C6A667]" />
                          <span>{t('Đổi game khác', 'Surprise Me')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : activeGame === 'wheel' ? (
              <LuckyWheelGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.wheel ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                onPlayReal={(useExtra) => handlePlayReal('wheel', useExtra)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'shake' ? (
              <ShakePhoneGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.shake ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                onPlayReal={(useExtra) => handlePlayReal('shake', useExtra)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'fortune' ? (
              <FortuneStickGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                products={products}
                remainingFreeToday={remainingFreeToday.fortune ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                onPlayReal={(useExtra) => handlePlayReal('fortune', useExtra)}
                onAddProductToCart={handleAddMatchedProduct}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'quiz' ? (
              <PersonalityQuizGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                personalities={personalities}
                products={products}
                remainingFreeToday={remainingFreeToday.quiz ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                onAddProductToCart={handleAddMatchedProduct}
                onPlayReal={(useExtra) => handlePlayReal('quiz', useExtra)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'memory' ? (
              <MemoryMatchGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.memory ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                savedProgress={gameProgressMap.memory}
                onSaveProgress={saveProgressHandlers.memory}
                onPlayReal={(useExtra) => handlePlayReal('memory', useExtra)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'harvest' ? (
              <HighlandHarvestGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.harvest ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                savedProgress={gameProgressMap.harvest}
                onSaveProgress={saveProgressHandlers.harvest}
                onPlayReal={(useExtra, score) => handlePlayReal('harvest', useExtra, score)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'blockblast' ? (
              <BlockBlastGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.blockblast ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                savedProgress={gameProgressMap.blockblast}
                onSaveProgress={saveProgressHandlers.blockblast}
                onPlayReal={(useExtra, score) => handlePlayReal('blockblast', useExtra, score)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            ) : activeGame === 'cubeaway' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A1D14] border border-[#C6A667]/30 px-4 py-2.5 text-xs text-[#F8F5EF]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Box className="w-4 h-4 text-[#C6A667] shrink-0" />
                    <span className="font-bold truncate">
                      {t(
                        'ROAR Cube 3D · 200+ màn · Đổi Xu nhận Voucher ROAR Coffee & Đấu 1v1 PvP',
                        'ROAR Cube 3D · 200+ Levels · Redeem ROAR Coffee Vouchers & 1v1 PvP'
                      )}
                    </span>
                  </div>
                  <Link
                    to={localePath('/game')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] text-[#0E1512] font-extrabold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t('Mở Toàn Màn Hình', 'Full Screen')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div
                  className="relative w-full h-[76dvh] min-h-[600px] max-h-[820px] rounded-2xl overflow-hidden border border-[#C6A667]/35 shadow-xl bg-[#0D1117]"
                  style={{ touchAction: 'none' }}
                >
                  <React.Suspense
                    fallback={
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0D1117] text-[#F8F5EF] gap-3">
                        <div className="w-9 h-9 rounded-xl border-2 border-[#C6A667]/30 border-t-[#C6A667] animate-spin" />
                        <span className="text-xs font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                          {t('Đang khởi tạo đấu trường 3D ARROW Cube Away...', 'Loading 3D ARROW Cube Away...')}
                        </span>
                      </div>
                    }
                  >
                    <ArrowCubeAwayV1
                      embedded
                      memberUser={user}
                      onRequireMemberLogin={() =>
                        navigate(`${localePath('/account')}?redirect=${encodeURIComponent(localePath('/play/cubeaway'))}`)
                      }
                      onMemberSignOut={() => {
                        clearAuthSession();
                        showToast(t('Đã đăng xuất tài khoản Thành viên ROAR.', 'Signed out of ROAR Member Account.'));
                      }}
                      onApplyVoucher={(voucher) => {
                        const clean = String(voucher.code || '').trim().toUpperCase();
                        if (!clean) return;
                        setPendingVoucherCode(clean);
                        try {
                          window.sessionStorage.setItem('roar_pending_promo', clean);
                        } catch {
                          // ignore
                        }
                        showToast(
                          t(
                            `Đã áp dụng Voucher ${clean} (${voucher.title}) vào Giỏ hàng ROAR Coffee!`,
                            `Applied Voucher ${clean} (${voucher.title}) to your ROAR Coffee Cart!`
                          )
                        );
                        navigate(localePath(cart.length > 0 ? '/checkout' : '/shop'));
                      }}
                      onLevelCleared={({ level, score }) => {
                        const prev = gameProgressMap.cubeaway;
                        handleSaveGameProgress('cubeaway', {
                          currentLevel: Math.max(1, level),
                          maxLevel: Math.max(1, level, prev?.max_level || 1),
                          bestScore: Math.max(score, prev?.best_score || 0),
                        });
                      }}
                    />
                  </React.Suspense>
                </div>
              </div>
            ) : activeGame === 'candysaga' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#12261C] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo Vương Quốc Kẹo ROAR...', 'Loading ROAR Candy Saga...')}
                  </div>
                }
              >
                <CandySagaGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.candysaga ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.candysaga}
                  onSaveProgress={saveProgressHandlers.candysaga}
                  onPlayReal={(useExtra, score) => handlePlayReal('candysaga', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'fruitninja' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#1A0E08] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo võ đường Fruit Ninja ROAR...', 'Loading ROAR Fruit Ninja Dojo...')}
                  </div>
                }
              >
                <FruitNinjaGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.fruitninja ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.fruitninja}
                  onSaveProgress={saveProgressHandlers.fruitninja}
                  onPlayReal={(useExtra, score) => handlePlayReal('fruitninja', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'mergecup' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#1B120C] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo ROAR Merge Cup...', 'Loading ROAR Merge Cup...')}
                  </div>
                }
              >
                <MergeCupGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.mergecup ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.mergecup}
                  onSaveProgress={saveProgressHandlers.mergecup}
                  onPlayReal={(useExtra, score) => handlePlayReal('mergecup', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'tripletile' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#0E2B1E] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo ROAR Triple Tile...', 'Loading ROAR Triple Tile...')}
                  </div>
                }
              >
                <TripleTileGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.tripletile ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.tripletile}
                  onSaveProgress={saveProgressHandlers.tripletile}
                  onPlayReal={(useExtra, score) => handlePlayReal('tripletile', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'layersort' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#0E2430] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo Coffee Layer Sort...', 'Loading Coffee Layer Sort...')}
                  </div>
                }
              >
                <CoffeeLayerSortGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.layersort ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.layersort}
                  onSaveProgress={saveProgressHandlers.layersort}
                  onPlayReal={(useExtra, score) => handlePlayReal('layersort', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'baristarush' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#2A1910] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở quầy Good Barista Rush...', 'Opening Good Barista Rush...')}
                  </div>
                }
              >
                <BaristaRushGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.baristarush ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.baristarush}
                  onSaveProgress={saveProgressHandlers.baristarush}
                  onPlayReal={(useExtra, score) => handlePlayReal('baristarush', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'woodbolts' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#2E1B11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi tạo bàn gỗ Wood Bolts...', 'Loading Wood Nuts & Bolts...')}
                  </div>
                }
              >
                <WoodBoltsGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.woodbolts ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.woodbolts}
                  onSaveProgress={saveProgressHandlers.woodbolts}
                  onPlayReal={(useExtra, score) => handlePlayReal('woodbolts', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'latteart' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Latte Art Studio...', 'Opening ROAR Latte Art Studio...')}
                  </div>
                }
              >
                <LatteArtGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.latteart ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.latteart}
                  onSaveProgress={saveProgressHandlers.latteart}
                  onPlayReal={(useExtra, score) => handlePlayReal('latteart', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roaster' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#160D08] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi động trống rang Master Roaster...', 'Heating up Master Roaster Drum...')}
                  </div>
                }
              >
                <MasterRoasterGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roaster ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roaster}
                  onSaveProgress={saveProgressHandlers.roaster}
                  onPlayReal={(useExtra, score) => handlePlayReal('roaster', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'phinstack' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang tải Phin Stack Tower...', 'Loading Phin Stack Tower...')}
                  </div>
                }
              >
                <PhinStackGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.phinstack ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.phinstack}
                  onSaveProgress={saveProgressHandlers.phinstack}
                  onPlayReal={(useExtra, score) => handlePlayReal('phinstack', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'pinball' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở bàn ROAR Pinball Cao Nguyên...', 'Loading ROAR Highland Pinball...')}
                  </div>
                }
              >
                <PinballGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.pinball ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.pinball}
                  onSaveProgress={saveProgressHandlers.pinball}
                  onPlayReal={(useExtra, score) => handlePlayReal('pinball', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'beandash' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang khởi động đường chạy ROAR Bean Dash...', 'Starting ROAR Bean Dash...')}
                  </div>
                }
              >
                <BeanDashGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.beandash ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.beandash}
                  onSaveProgress={saveProgressHandlers.beandash}
                  onPlayReal={(useExtra, score) => handlePlayReal('beandash', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'wordbrew' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Ô Chữ Cà Phê Word Brew...', 'Opening Word Brew Daily Puzzle...')}
                  </div>
                }
              >
                <WordBrewGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.wordbrew ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.wordbrew}
                  onSaveProgress={saveProgressHandlers.wordbrew}
                  onPlayReal={(useExtra, score) => handlePlayReal('wordbrew', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roar2048' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR 2048 Tiến Hóa Cà Phê...', 'Opening ROAR 2048...')}
                  </div>
                }
              >
                <Roar2048Game
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roar2048 ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roar2048}
                  onSaveProgress={saveProgressHandlers.roar2048}
                  onPlayReal={(useExtra, score) => handlePlayReal('roar2048', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'coffeeconnect' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Coffee Connect...', 'Opening Coffee Connect...')}
                  </div>
                }
              >
                <CoffeeConnectGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.coffeeconnect ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.coffeeconnect}
                  onSaveProgress={saveProgressHandlers.coffeeconnect}
                  onPlayReal={(useExtra, score) => handlePlayReal('coffeeconnect', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarfarm' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Nông Trại Tây Nguyên ROAR Farm...', 'Opening ROAR Farm Mini...')}
                  </div>
                }
              >
                <RoarFarmGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarfarm ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarfarm}
                  onSaveProgress={saveProgressHandlers.roarfarm}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarfarm', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'phindrip' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071A11] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Phin Drip Master...', 'Opening Phin Drip Master...')}
                  </div>
                }
              >
                <PhinDripGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.phindrip ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.phindrip}
                  onSaveProgress={saveProgressHandlers.phindrip}
                  onPlayReal={(useExtra, score) => handlePlayReal('phindrip', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'plinko' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Plinko...', 'Opening ROAR Plinko...')}
                  </div>
                }
              >
                <RoarPlinkoGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.plinko ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.plinko}
                  onSaveProgress={saveProgressHandlers.plinko}
                  onPlayReal={(useExtra, score) => handlePlayReal('plinko', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'clawmachine' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Máy Gắp 8 Linh Vật...', 'Opening ROAR Claw Machine...')}
                  </div>
                }
              >
                <RoarClawMachineGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.clawmachine ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.clawmachine}
                  onSaveProgress={saveProgressHandlers.clawmachine}
                  onPlayReal={(useExtra, score) => handlePlayReal('clawmachine', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'coffeejam' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Coffee Jam...', 'Opening ROAR Coffee Jam...')}
                  </div>
                }
              >
                <RoarCoffeeJamGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.coffeejam ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.coffeejam}
                  onSaveProgress={saveProgressHandlers.coffeejam}
                  onPlayReal={(useExtra, score) => handlePlayReal('coffeejam', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'scratchcard' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở Thẻ Cào Nhũ Vàng R-O-A-R...', 'Opening Scratch & Roar...')}
                  </div>
                }
              >
                <RoarScratchCardGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.scratchcard ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.scratchcard}
                  onSaveProgress={saveProgressHandlers.scratchcard}
                  onPlayReal={(useExtra, score) => handlePlayReal('scratchcard', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'beattap' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Beat Tap...', 'Opening ROAR Beat Tap...')}
                  </div>
                }
              >
                <RoarBeatTapGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.beattap ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.beattap}
                  onSaveProgress={saveProgressHandlers.beattap}
                  onPlayReal={(useExtra, score) => handlePlayReal('beattap', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'bubblepop' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bubble Pop...', 'Opening ROAR Bubble Pop...')}
                  </div>
                }
              >
                <RoarBubblePopGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.bubblepop ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.bubblepop}
                  onSaveProgress={saveProgressHandlers.bubblepop}
                  onPlayReal={(useExtra, score) => handlePlayReal('bubblepop', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'brickbreaker' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Brick Breaker...', 'Opening ROAR Brick Breaker...')}
                  </div>
                }
              >
                <RoarBrickBreakerGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.brickbreaker ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.brickbreaker}
                  onSaveProgress={saveProgressHandlers.brickbreaker}
                  onPlayReal={(useExtra, score) => handlePlayReal('brickbreaker', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'flappyeagle' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Flappy Eagle...', 'Opening ROAR Flappy Eagle...')}
                  </div>
                }
              >
                <RoarFlappyEagleGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.flappyeagle ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.flappyeagle}
                  onSaveProgress={saveProgressHandlers.flappyeagle}
                  onPlayReal={(useExtra, score) => handlePlayReal('flappyeagle', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'slitherbean' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Slither Bean...', 'Opening ROAR Slither Bean...')}
                  </div>
                }
              >
                <RoarSlitherBeanGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.slitherbean ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.slitherbean}
                  onSaveProgress={saveProgressHandlers.slitherbean}
                  onPlayReal={(useExtra, score) => handlePlayReal('slitherbean', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'knifehit' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Knife Hit...', 'Opening ROAR Knife Hit...')}
                  </div>
                }
              >
                <RoarKnifeHitGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.knifehit ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.knifehit}
                  onSaveProgress={saveProgressHandlers.knifehit}
                  onPlayReal={(useExtra, score) => handlePlayReal('knifehit', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'cutbean' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cut the Bean...', 'Opening ROAR Cut the Bean...')}
                  </div>
                }
              >
                <RoarCutBeanGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.cutbean ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.cutbean}
                  onSaveProgress={saveProgressHandlers.cutbean}
                  onPlayReal={(useExtra, score) => handlePlayReal('cutbean', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarzuma' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Zuma Temple...', 'Opening ROAR Zuma Temple...')}
                  </div>
                }
              >
                <RoarZumaGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarzuma ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarzuma}
                  onSaveProgress={saveProgressHandlers.roarzuma}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarzuma', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsurvivor' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Survivor Arena...', 'Opening ROAR Survivor Arena...')}
                  </div>
                }
              >
                <RoarSurvivorGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsurvivor ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsurvivor}
                  onSaveProgress={saveProgressHandlers.roarsurvivor}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsurvivor', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarhelix' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Helix Drop 3D...', 'Opening ROAR Helix Drop 3D...')}
                  </div>
                }
              >
                <RoarHelixGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarhelix ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarhelix}
                  onSaveProgress={saveProgressHandlers.roarhelix}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarhelix', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarminer' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đào Vàng...', 'Opening ROAR Gold Miner...')}
                  </div>
                }
              >
                <RoarGoldMinerGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarminer ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarminer}
                  onSaveProgress={saveProgressHandlers.roarminer}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarminer', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roararcher' ? (
              <React.Suspense
                fallback={
                  <div className="h-[420px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cung Thủ...', 'Opening ROAR Archer Duel...')}
                  </div>
                }
              >
                <RoarArcherGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roararcher ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roararcher}
                  onSaveProgress={saveProgressHandlers.roararcher}
                  onPlayReal={(useExtra, score) => handlePlayReal('roararcher', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmahjong' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#071E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Mạt Chược Chill...', 'Opening ROAR Mahjong Solitaire...')}
                  </div>
                }
              >
                <RoarMahjongGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmahjong ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmahjong}
                  onSaveProgress={saveProgressHandlers.roarmahjong}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmahjong', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmotor' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0B1E14] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Lái Xe Cao Nguyên...', 'Opening ROAR Hill Climb Coffee...')}
                  </div>
                }
              >
                <RoarMotorGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmotor ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmotor}
                  onSaveProgress={saveProgressHandlers.roarmotor}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmotor', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarchess' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#1F150B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Caro Đấu Trí...', 'Opening ROAR Gomoku Arena...')}
                  </div>
                }
              >
                <RoarChessGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarchess ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarchess}
                  onSaveProgress={saveProgressHandlers.roarchess}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarchess', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarfish' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0D2130] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Câu Cá Chill...', 'Opening ROAR Highland Fishing...')}
                  </div>
                }
              >
                <RoarFishGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarfish ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarfish}
                  onSaveProgress={saveProgressHandlers.roarfish}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarfish', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartower' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1D13] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Thủ Thành Cà Phê...', 'Opening ROAR Highland Defense...')}
                  </div>
                }
              >
                <RoarTowerGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartower ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartower}
                  onSaveProgress={saveProgressHandlers.roartower}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartower', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbilliards' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1D13] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bida 8 Bi Hoàng Gia...', 'Opening ROAR Royal Billiards...')}
                  </div>
                }
              >
                <RoarBilliardsGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbilliards ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbilliards}
                  onSaveProgress={saveProgressHandlers.roarbilliards}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbilliards', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarangry' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1D13] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Rồng Phá Thành...', 'Opening ROAR Slingshot Siege...')}
                  </div>
                }
              >
                <RoarSlingshotGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarangry ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarangry}
                  onSaveProgress={saveProgressHandlers.roarangry}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarangry', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsolitaire' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1D13] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bài Tây Hoàng Gia...', 'Opening ROAR Grand Solitaire...')}
                  </div>
                }
              >
                <RoarSolitaireGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsolitaire ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsolitaire}
                  onSaveProgress={saveProgressHandlers.roarsolitaire}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsolitaire', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarchessmaster' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#1A130D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Vua Hoàng Gia...', 'Opening ROAR Grandmaster Chess...')}
                  </div>
                }
              >
                <RoarChessMasterGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarchessmaster ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarchessmaster}
                  onSaveProgress={saveProgressHandlers.roarchessmaster}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarchessmaster', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartetris' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1D13] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xếp Gạch Hoàng Kim...', 'Opening ROAR Imperial Tetrix...')}
                  </div>
                }
              >
                <RoarTetrisGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartetris ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartetris}
                  onSaveProgress={saveProgressHandlers.roartetris}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartetris', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardragonrun' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Rồng Không Kích...', 'Opening ROAR Dragon Sky Raid...')}
                  </div>
                }
              >
                <RoarDragonFlightGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardragonrun ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardragonrun}
                  onSaveProgress={saveProgressHandlers.roardragonrun}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardragonrun', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartienlen' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Tiến Lên Miền Nam...', 'Opening ROAR Thirteen Cards...')}
                  </div>
                }
              >
                <RoarTienLenGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartienlen ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartienlen}
                  onSaveProgress={saveProgressHandlers.roartienlen}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartienlen', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarxiangqi' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Tướng Hoàng Kim...', 'Opening ROAR Imperial Xiangqi...')}
                  </div>
                }
              >
                <RoarXiangqiGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarxiangqi ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarxiangqi}
                  onSaveProgress={saveProgressHandlers.roarxiangqi}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarxiangqi', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsudoku' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Sudoku Hoàng Gia...', 'Opening ROAR Royal Sudoku...')}
                  </div>
                }
              >
                <RoarSudokuGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsudoku ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsudoku}
                  onSaveProgress={saveProgressHandlers.roarsudoku}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsudoku', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmines' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Dò Mìn Cao Nguyên...', 'Opening ROAR Highland Minesweeper...')}
                  </div>
                }
              >
                <RoarMinesweeperGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmines ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmines}
                  onSaveProgress={saveProgressHandlers.roarmines}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmines', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarairhockey' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Khúc Côn Cầu Neon...', 'Opening ROAR Neon Air Hockey...')}
                  </div>
                }
              >
                <RoarAirHockeyGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarairhockey ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarairhockey}
                  onSaveProgress={saveProgressHandlers.roarairhockey}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarairhockey', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarstackjump' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#081F17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nhảy Bậc Đỉnh Cao...', 'Opening ROAR Highland Sky Jump...')}
                  </div>
                }
              >
                <RoarSkyJumpGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarstackjump ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarstackjump}
                  onSaveProgress={saveProgressHandlers.roarstackjump}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarstackjump', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardrift' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#05140E] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cao Tốc Neon 3D...', 'Opening ROAR Neon Drift 3D...')}
                  </div>
                }
              >
                <RoarNeonDriftGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardrift ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardrift}
                  onSaveProgress={saveProgressHandlers.roardrift}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardrift', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roargolf' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#071912] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Golf Hoàng Gia...', 'Opening ROAR Highland Mini-Golf...')}
                  </div>
                }
              >
                <RoarHighlandGolfGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roargolf ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roargolf}
                  onSaveProgress={saveProgressHandlers.roargolf}
                  onPlayReal={(useExtra, score) => handlePlayReal('roargolf', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarpiano' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#040F0B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Piano Hoàng Gia...', 'Opening ROAR Royal Piano...')}
                  </div>
                }
              >
                <RoarPianoConcertGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarpiano ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarpiano}
                  onSaveProgress={saveProgressHandlers.roarpiano}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarpiano', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbowling' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#040D0A] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bowling Hoàng Gia 3D...', 'Opening ROAR Royal Bowling 3D...')}
                  </div>
                }
              >
                <RoarNeonBowlingGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbowling ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbowling}
                  onSaveProgress={saveProgressHandlers.roarbowling}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbowling', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmaze' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#040E0A] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Mê Cung Neon...', 'Opening ROAR Neon Maze...')}
                  </div>
                }
              >
                <RoarNeonMazeGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmaze ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmaze}
                  onSaveProgress={saveProgressHandlers.roarmaze}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmaze', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbasket' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#041A12] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Dunk Rush 3D...', 'Opening ROAR Dunk Rush 3D...')}
                  </div>
                }
              >
                <RoarDunkRushGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbasket ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbasket}
                  onSaveProgress={saveProgressHandlers.roarbasket}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbasket', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcyberbeat' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#020B08] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Neon Saber Stereo...', 'Opening ROAR Neon Saber...')}
                  </div>
                }
              >
                <RoarNeonSaberGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcyberbeat ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcyberbeat}
                  onSaveProgress={saveProgressHandlers.roarcyberbeat}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcyberbeat', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsmash' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#062117] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Smash Court Pickleball...', 'Opening ROAR Smash Court...')}
                  </div>
                }
              >
                <RoarSmashCourtGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsmash ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsmash}
                  onSaveProgress={saveProgressHandlers.roarsmash}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsmash', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarhex' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#072218] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Hexa Sort 3D...', 'Opening ROAR Hexa Sort 3D...')}
                  </div>
                }
              >
                <RoarHexaSortGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarhex ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarhex}
                  onSaveProgress={saveProgressHandlers.roarhex}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarhex', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roargalaxy' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#020812] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Chiến Cơ Thiên Hà...', 'Opening ROAR Astro Blaster...')}
                  </div>
                }
              >
                <RoarAstroBlasterGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roargalaxy ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roargalaxy}
                  onSaveProgress={saveProgressHandlers.roargalaxy}
                  onPlayReal={(useExtra, score) => handlePlayReal('roargalaxy', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsuika' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Suika Drop · Ghép Hạt Tây Nguyên...', 'Opening ROAR Suika Drop...')}
                  </div>
                }
              >
                <RoarSuikaDropGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsuika ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsuika}
                  onSaveProgress={saveProgressHandlers.roarsuika}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsuika', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarpenalty' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Penalty King 3D...', 'Opening ROAR Penalty King 3D...')}
                  </div>
                }
              >
                <RoarPenaltyKingGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarpenalty ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarpenalty}
                  onSaveProgress={saveProgressHandlers.roarpenalty}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarpenalty', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarnutsort' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nut & Cacao Sort...', 'Opening ROAR Nut & Cacao Sort...')}
                  </div>
                }
              >
                <RoarNutSortGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarnutsort ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarnutsort}
                  onSaveProgress={saveProgressHandlers.roarnutsort}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarnutsort', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardarts' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#160C07] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Dart Master 501...', 'Opening ROAR Dart Master 501...')}
                  </div>
                }
              >
                <RoarDartMasterGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardarts ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardarts}
                  onSaveProgress={saveProgressHandlers.roardarts}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardarts', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarrhythmchef' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Rhythm Chef Barista...', 'Opening ROAR Rhythm Chef...')}
                  </div>
                }
              >
                <RoarRhythmChefGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarrhythmchef ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarrhythmchef}
                  onSaveProgress={saveProgressHandlers.roarrhythmchef}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarrhythmchef', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roaroanquan' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Ô Ăn Quan Cao Nguyên...', 'Opening ROAR Highland Mancala...')}
                  </div>
                }
              >
                <RoarOAnQuanGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roaroanquan ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roaroanquan}
                  onSaveProgress={saveProgressHandlers.roaroanquan}
                  onPlayReal={(useExtra, score) => handlePlayReal('roaroanquan', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarludo' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Cá Ngựa Hoàng Gia...', 'Opening ROAR Royal Ludo...')}
                  </div>
                }
              >
                <RoarLudoGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarludo ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarludo}
                  onSaveProgress={saveProgressHandlers.roarludo}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarludo', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardripdraw' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Drip Draw · Vẽ Đường Dẫn Cốt Phin...', 'Opening ROAR Drip Draw...')}
                  </div>
                }
              >
                <RoarDripDrawGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardripdraw ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardripdraw}
                  onSaveProgress={saveProgressHandlers.roardripdraw}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardripdraw', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarespressopipe' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#160D08] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Espresso Pipe · Nối Ống Chiết Xuất...', 'Opening ROAR Espresso Pipe...')}
                  </div>
                }
              >
                <RoarEspressoPipeGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarespressopipe ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarespressopipe}
                  onSaveProgress={saveProgressHandlers.roarespressopipe}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarespressopipe', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarothello' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Lật Bazan (Othello 8×8)...', 'Opening ROAR Basalt Othello...')}
                  </div>
                }
              >
                <RoarOthelloGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarothello ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarothello}
                  onSaveProgress={saveProgressHandlers.roarothello}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarothello', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcaromaster' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Caro Cao Nguyên 13×13...', 'Opening ROAR Highland Gomoku 13×13...')}
                  </div>
                }
              >
                <RoarCaroMasterGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcaromaster ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcaromaster}
                  onSaveProgress={saveProgressHandlers.roarcaromaster}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcaromaster', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbaucuatet' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bầu Cua Cao Nguyên...', 'Opening ROAR Highland Bầu Cua...')}
                  </div>
                }
              >
                <RoarBauCuaGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbaucuatet ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbaucuatet}
                  onSaveProgress={saveProgressHandlers.roarbaucuatet}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbaucuatet', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcuppinglab' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cupping Master Thử Nếm...', 'Opening ROAR Specialty Cupping Lab...')}
                  </div>
                }
              >
                <RoarCuppingLabGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcuppinglab ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcuppinglab}
                  onSaveProgress={saveProgressHandlers.roarcuppinglab}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcuppinglab', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarroastcurve' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nhịp Rang 210°C...', 'Opening ROAR 210°C Roast Curve...')}
                  </div>
                }
              >
                <RoarRoastCurveGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarroastcurve ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarroastcurve}
                  onSaveProgress={saveProgressHandlers.roarroastcurve}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarroastcurve', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarwordsearch' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Ô Chữ Cà Phê 8×8...', 'Opening ROAR Coffee Word Search...')}
                  </div>
                }
              >
                <RoarWordSearchGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarwordsearch ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarwordsearch}
                  onSaveProgress={saveProgressHandlers.roarwordsearch}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarwordsearch', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarroasterytycoon' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Empire · Đế Chế Xưởng Rang...', 'Opening ROAR Empire Tycoon...')}
                  </div>
                }
              >
                <RoarRoasteryTycoonGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarroasterytycoon ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarroasterytycoon}
                  onSaveProgress={saveProgressHandlers.roarroasterytycoon}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarroasterytycoon', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarroguedeck' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Chiến Thần Thẻ Bài...', 'Opening ROAR Roguelike Deckbuilder...')}
                  </div>
                }
              >
                <RoarRogueDeckGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarroguedeck ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarroguedeck}
                  onSaveProgress={saveProgressHandlers.roarroguedeck}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarroguedeck', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardungeonrpg' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Hầm Ngục Đại Ngàn RPG...', 'Opening ROAR Dungeon Action RPG...')}
                  </div>
                }
              >
                <RoarDungeonRpgGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardungeonrpg ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardungeonrpg}
                  onSaveProgress={saveProgressHandlers.roardungeonrpg}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardungeonrpg', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartacticsgrid' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Tactics · Chiến Thuật 8 Linh Vật...', 'Opening ROAR Tactics RPG...')}
                  </div>
                }
              >
                <RoarTacticsGridGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartacticsgrid ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartacticsgrid}
                  onSaveProgress={saveProgressHandlers.roartacticsgrid}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartacticsgrid', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmetroidrun' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cyber Express Platformer...', 'Opening ROAR Cyber Express...')}
                  </div>
                }
              >
                <RoarMetroidRunGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmetroidrun ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmetroidrun}
                  onSaveProgress={saveProgressHandlers.roarmetroidrun}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmetroidrun', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcybervolley' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cyber Volley...', 'Opening ROAR Cyber Volley...')}
                  </div>
                }
              >
                <RoarCyberVolleyGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcybervolley ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcybervolley}
                  onSaveProgress={saveProgressHandlers.roarcybervolley}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcybervolley', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarholeio' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Espresso Vortex...', 'Opening ROAR Espresso Vortex...')}
                  </div>
                }
              >
                <RoarBlackHoleGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarholeio ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarholeio}
                  onSaveProgress={saveProgressHandlers.roarholeio}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarholeio', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roargravitydash' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Gravity Dash...', 'Opening ROAR Gravity Dash...')}
                  </div>
                }
              >
                <RoarGravityDashGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roargravitydash ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roargravitydash}
                  onSaveProgress={saveProgressHandlers.roargravitydash}
                  onPlayReal={(useExtra, score) => handlePlayReal('roargravitydash', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarblockcrush' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Plasma Ballz...', 'Opening ROAR Plasma Ballz...')}
                  </div>
                }
              >
                <RoarPlasmaBallzGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarblockcrush ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarblockcrush}
                  onSaveProgress={saveProgressHandlers.roarblockcrush}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarblockcrush', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarrhythmbeat' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cyber Taiko...', 'Opening ROAR Cyber Taiko...')}
                  </div>
                }
              >
                <RoarTaikoDrumGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarrhythmbeat ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarrhythmbeat}
                  onSaveProgress={saveProgressHandlers.roarrhythmbeat}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarrhythmbeat', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarlasercore' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Laser Prism...', 'Opening ROAR Laser Prism...')}
                  </div>
                }
              >
                <RoarLaserPrismGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarlasercore ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarlasercore}
                  onSaveProgress={saveProgressHandlers.roarlasercore}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarlasercore', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarblackjack' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xì Dách Hoàng Gia...', 'Opening ROAR Royal Blackjack...')}
                  </div>
                }
              >
                <RoarBlackjackGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarblackjack ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarblackjack}
                  onSaveProgress={saveProgressHandlers.roarblackjack}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarblackjack', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarnonogram' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Picross Hạt Vàng...', 'Opening ROAR Bean Picross...')}
                  </div>
                }
              >
                <RoarNonogramGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarnonogram ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarnonogram}
                  onSaveProgress={saveProgressHandlers.roarnonogram}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarnonogram', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarpinpoint' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Săn Đỉnh Espresso...', 'Opening ROAR 9-Bar Espresso Dial...')}
                  </div>
                }
              >
                <RoarPressureDialGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarpinpoint ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarpinpoint}
                  onSaveProgress={saveProgressHandlers.roarpinpoint}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarpinpoint', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarflipcard' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đảo Đèn Pha Lê...', 'Opening ROAR Highland Lights Out...')}
                  </div>
                }
              >
                <RoarLightsOutGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarflipcard ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarflipcard}
                  onSaveProgress={saveProgressHandlers.roarflipcard}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarflipcard', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmole' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bảo Vệ Vườn Cà Phê...', 'Opening ROAR Highland Farm Guard...')}
                  </div>
                }
              >
                <RoarFarmGuardGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmole ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmole}
                  onSaveProgress={saveProgressHandlers.roarmole}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmole', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarvault' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Giải Mã Két Rang...', 'Opening ROAR Mastermind Roast Code...')}
                  </div>
                }
              >
                <RoarRoastCodeGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarvault ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarvault}
                  onSaveProgress={saveProgressHandlers.roarvault}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarvault', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardomino' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#04140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Đô-mi-nô Cà Phê...', 'Opening ROAR Coffee Dominoes...')}
                  </div>
                }
              >
                <RoarDominoGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardomino ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardomino}
                  onSaveProgress={saveProgressHandlers.roardomino}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardomino', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcheckers' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#120D0A] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cờ Đam Cao Nguyên...', 'Opening ROAR Highland Checkers...')}
                  </div>
                }
              >
                <RoarCheckersGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcheckers ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcheckers}
                  onSaveProgress={saveProgressHandlers.roarcheckers}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcheckers', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarconnect4' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#05140D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nối 4 Hạt Vàng...', 'Opening ROAR Golden Connect Four...')}
                  </div>
                }
              >
                <RoarConnectFourGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarconnect4 ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarconnect4}
                  onSaveProgress={saveProgressHandlers.roarconnect4}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarconnect4', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsimon' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#08130E] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Chuỗi Hương Vị...', 'Opening ROAR Aroma Simon...')}
                  </div>
                }
              >
                <RoarSimonBrewGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsimon ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsimon}
                  onSaveProgress={saveProgressHandlers.roarsimon}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsimon', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartyping' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#120D09] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Phản Xạ Gọi Món...', 'Opening ROAR Barista Order Blitz...')}
                  </div>
                }
              >
                <RoarBaristaOrderRushGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartyping ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartyping}
                  onSaveProgress={saveProgressHandlers.roartyping}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartyping', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmancala' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#1B120C] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Gieo Hạt Cao Nguyên...', 'Opening ROAR Coffee Mancala...')}
                  </div>
                }
              >
                <RoarMancalaGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmancala ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmancala}
                  onSaveProgress={saveProgressHandlers.roarmancala}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmancala', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsliding15' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E1E17] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xếp Hình Hạt Rang...', 'Opening ROAR Sliding Roast 15...')}
                  </div>
                }
              >
                <RoarSlidingPuzzleGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsliding15 ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsliding15}
                  onSaveProgress={saveProgressHandlers.roarsliding15}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsliding15', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarkingdom' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#17121E] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Vua Rang Cà Phê...', 'Opening ROAR Roastery Reign...')}
                  </div>
                }
              >
                <RoarRoasteryReignGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarkingdom ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarkingdom}
                  onSaveProgress={saveProgressHandlers.roarkingdom}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarkingdom', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarscale' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#13191D] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Cân V60 Chuẩn Vị...', 'Opening ROAR V60 Pour-Over Scale...')}
                  </div>
                }
              >
                <RoarPourOverBalanceGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarscale ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarscale}
                  onSaveProgress={saveProgressHandlers.roarscale}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarscale', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartrivia' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0A1F18] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đấu Trường Q-Grader...', 'Opening ROAR Q-Grader Trivia...')}
                  </div>
                }
              >
                <RoarCoffeeQuizDuelGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartrivia ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartrivia}
                  onSaveProgress={saveProgressHandlers.roartrivia}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartrivia', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbattleship' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#071824] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Hải Chiến Cà Phê...', 'Opening ROAR Coffee Fleet 7×7...')}
                  </div>
                }
              >
                <RoarCoffeeFleetGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbattleship ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbattleship}
                  onSaveProgress={saveProgressHandlers.roarbattleship}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbattleship', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarwordle' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#14171A] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đoán Từ Cà Phê...', 'Opening ROAR Coffee Wordle...')}
                  </div>
                }
              >
                <RoarCoffeeWordleGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarwordle ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarwordle}
                  onSaveProgress={saveProgressHandlers.roarwordle}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarwordle', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roaryatzy' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E2419] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xúc Xắc Hạt Rang...', 'Opening ROAR Coffee Yatzy...')}
                  </div>
                }
              >
                <RoarBeanYatzyGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roaryatzy ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roaryatzy}
                  onSaveProgress={saveProgressHandlers.roaryatzy}
                  onPlayReal={(useExtra, score) => handlePlayReal('roaryatzy', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarstroop' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#111827] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bẫy Sắc Màu Hương Vị...', 'Opening ROAR Aroma Stroop...')}
                  </div>
                }
              >
                <RoarFlavorStroopGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarstroop ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarstroop}
                  onSaveProgress={saveProgressHandlers.roarstroop}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarstroop', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarkakuro' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#17130E] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Ma Trận Pha Chế...', 'Opening ROAR Brew Sum 4×4...')}
                  </div>
                }
              >
                <RoarMathGridGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarkakuro ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarkakuro}
                  onSaveProgress={saveProgressHandlers.roarkakuro}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarkakuro', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardashserve' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Dây Chuyền Rang Xay...', 'Opening ROAR Bean Conveyor 50s...')}
                  </div>
                }
              >
                <RoarConveyorSortGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardashserve ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardashserve}
                  onSaveProgress={saveProgressHandlers.roardashserve}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardashserve', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbrewdef' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Thủ Thành Cao Nguyên...', 'Opening ROAR Highland Brew Defense...')}
                  </div>
                }
              >
                <RoarBrewDefenseGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbrewdef ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbrewdef}
                  onSaveProgress={saveProgressHandlers.roarbrewdef}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbrewdef', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarcafejump' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Hạt Nhảy Tầng Mây...', 'Opening ROAR Highland Sky Jump...')}
                  </div>
                }
              >
                <RoarBeanJumpGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarcafejump ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarcafejump}
                  onSaveProgress={saveProgressHandlers.roarcafejump}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarcafejump', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarespressoshot' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Pháo Đạn Espresso...', 'Opening ROAR Espresso Ricochet...')}
                  </div>
                }
              >
                <RoarEspressoRicochetGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarespressoshot ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarespressoshot}
                  onSaveProgress={saveProgressHandlers.roarespressoshot}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarespressoshot', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmusicbeat' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR DJ Nhịp Điệu Rang...', 'Opening ROAR DJ Beat Rush...')}
                  </div>
                }
              >
                <RoarRoastRhythmGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmusicbeat ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmusicbeat}
                  onSaveProgress={saveProgressHandlers.roarmusicbeat}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmusicbeat', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarflipsaga' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nổ Chuỗi Hạt Vàng...', 'Opening ROAR Golden Bean Chain Pop...')}
                  </div>
                }
              >
                <RoarBeanChainGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarflipsaga ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarflipsaga}
                  onSaveProgress={saveProgressHandlers.roarflipsaga}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarflipsaga', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsprintcup' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Shipper Siêu Tốc...', 'Opening ROAR Barista Sprint...')}
                  </div>
                }
              >
                <RoarBaristaSprintGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsprintcup ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsprintcup}
                  onSaveProgress={saveProgressHandlers.roarsprintcup}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsprintcup', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarfrogger' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Hạt Qua Phố...', 'Opening ROAR Highland Crossing...')}
                  </div>
                }
              >
                <RoarBeanCrosserGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarfrogger ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarfrogger}
                  onSaveProgress={saveProgressHandlers.roarfrogger}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarfrogger', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarinvaders' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đại Chiến Sâu Hạt...', 'Opening ROAR Roast Invaders...')}
                  </div>
                }
              >
                <RoarBeanInvadersGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarinvaders ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarinvaders}
                  onSaveProgress={saveProgressHandlers.roarinvaders}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarinvaders', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarsnakegrid' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Rắn Hạt Cổ Điển...', 'Opening ROAR Espresso Snake...')}
                  </div>
                }
              >
                <RoarLatteSnakeGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarsnakegrid ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarsnakegrid}
                  onSaveProgress={saveProgressHandlers.roarsnakegrid}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarsnakegrid', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarbreakmatch' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Bóng Bàn Cao Nguyên...', 'Opening ROAR Highland Ping-Pong...')}
                  </div>
                }
              >
                <RoarCoffeePongGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarbreakmatch ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarbreakmatch}
                  onSaveProgress={saveProgressHandlers.roarbreakmatch}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarbreakmatch', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roartapbrew' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Nén Cà Phê 15kg...', 'Opening ROAR Barista Tamp Pro...')}
                  </div>
                }
              >
                <RoarEspressoTampGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roartapbrew ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roartapbrew}
                  onSaveProgress={saveProgressHandlers.roartapbrew}
                  onPlayReal={(useExtra, score) => handlePlayReal('roartapbrew', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarlattepour' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xếp Tầng Bánh & Trà...', 'Opening ROAR Café Tray Catcher...')}
                  </div>
                }
              >
                <RoarTrayBalanceGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarlattepour ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarlattepour}
                  onSaveProgress={saveProgressHandlers.roarlattepour}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarlattepour', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarfloodfill' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Lan Tỏa Hương Vị...', 'Opening ROAR Aroma Flood...')}
                  </div>
                }
              >
                <RoarAromaFloodGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarfloodfill ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarfloodfill}
                  onSaveProgress={saveProgressHandlers.roarfloodfill}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarfloodfill', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarmatchpair' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Xếp Tủ Cà Phê...', 'Opening ROAR Café Shelf Sort...')}
                  </div>
                }
              >
                <RoarShelfSortGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarmatchpair ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarmatchpair}
                  onSaveProgress={saveProgressHandlers.roarmatchpair}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarmatchpair', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roarwarcard' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Đại Chiến Linh Vật...', 'Opening ROAR Mascot Card Clash...')}
                  </div>
                }
              >
                <RoarMascotClashGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roarwarcard ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roarwarcard}
                  onSaveProgress={saveProgressHandlers.roarwarcard}
                  onPlayReal={(useExtra, score) => handlePlayReal('roarwarcard', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : activeGame === 'roardecoder' ? (
              <React.Suspense
                fallback={
                  <div className="h-[460px] rounded-2xl bg-[#0E151B] text-white flex items-center justify-center text-sm font-bold">
                    {t('Đang mở ROAR Giải Mã Nốt Hương...', 'Opening ROAR Coffee Anagram Blitz...')}
                  </div>
                }
              >
                <RoarAromaScrambleGame
                  lang={lang}
                  config={currentConfig}
                  rewards={currentRewards}
                  remainingFreeToday={remainingFreeToday.roardecoder ?? 0}
                  isSignedIn={Boolean(user)}
                  userPoints={userAvailablePts}
                  savedProgress={gameProgressMap.roardecoder}
                  onSaveProgress={saveProgressHandlers.roardecoder}
                  onPlayReal={(useExtra, score) => handlePlayReal('roardecoder', useExtra, score)}
                  onRequireLogin={() => navigate(localePath('/account'))}
                  onDemoResult={handleDemoResult}
                />
              </React.Suspense>
            ) : (
              <MysteryBoxGame
                lang={lang}
                config={currentConfig}
                rewards={currentRewards}
                remainingFreeToday={remainingFreeToday.mystery ?? 0}
                isSignedIn={Boolean(user)}
                userPoints={userAvailablePts}
                onPlayReal={(useExtra) => handlePlayReal('mystery', useExtra)}
                onRequireLogin={() => navigate(localePath('/account'))}
                onDemoResult={handleDemoResult}
              />
            )}
            </React.Suspense>
            </GameStageErrorBoundary>
            </div>
            </div>

            {/* Share-to-Unlock Extra Play (+1 Free Play across all 59 games, up to 2/day) + Social Share Bar */}
            {!isGameFullscreen && (
              <div className="mt-3 pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
                <div className="rounded-xl bg-[#00552B]/[0.07] dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/30 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#00552B] text-[#C6A667] flex items-center justify-center shrink-0">
                      <Zap className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111111] dark:text-[#F8F5EF]">
                        {t(
                          'Chia sẻ ngay · Mở khóa +1 lượt chơi miễn phí toàn hệ thống',
                          'Share Now · Unlock +1 Free Play Across All Games'
                        )}
                      </div>
                      <div className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {user
                          ? t(
                              `Hôm nay đã mở: ${shareBonusToday}/2 lượt thưởng · Áp dụng cho cả 59 game`,
                              `Unlocked today: ${shareBonusToday}/2 bonus plays · Works on all 59 games`
                            )
                          : t(
                              'Đăng nhập để nhận tối đa +2 lượt chơi miễn phí mỗi ngày khi chia sẻ',
                              'Sign in to earn up to +2 bonus plays daily when sharing'
                            )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sharingBonus}
                    onClick={handleShareUnlockPlay}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      shareBonusToday >= 2 && user
                        ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] border border-[#00552B]/25 dark:border-[#C6A667]/35'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>
                      {sharingBonus
                        ? t('Đang mở khóa...', 'Unlocking...')
                        : shareBonusToday >= 2 && user
                          ? t('Đã đủ 2/2 lượt · Chia sẻ thêm', 'Max 2/2 Today · Share Again')
                          : t('Chia sẻ nhận +1 lượt', 'Share for +1 Play')}
                    </span>
                  </button>
                </div>

                <SocialShareBar
                  lang={lang}
                  label={t('Chia sẻ game & rủ bạn săn quà:', 'Share game with friends:')}
                  onNotify={showToast}
                  payload={{
                    url: getGameShareUrl(activeGame),
                    title: `ROAR COFFEE® — ${lang === 'en' ? currentConfig.title_en : currentConfig.title_vi}`,
                    text:
                      lang === 'en'
                        ? `Play ${currentConfig.title_en} at ROAR COFFEE® and win real specialty coffee rewards!`
                        : `Chơi ngay ${currentConfig.title_vi} tại ROAR COFFEE® săn quà cà phê đặc sản miễn phí!`,
                    hashtags: ['ROARCOFFEE', 'RoarPlayAndWin', 'CaPheVietNam'],
                  }}
                />
              </div>
            )}
          </div>

          {/* Compact Viral Arena Strip: 4 High-Engagement Rituals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
            {[
              {
                to: '/giai-dau-tuan',
                icon: <Trophy className="w-4 h-4 text-[#C6A667]" />,
                title: t('Giải Đấu Tuần', 'Weekly Tourney'),
                sub: t('Top 10 · Rơi Voucher CN', 'Top 10 · Sunday Drops'),
              },
              {
                to: '/bo-suu-tap-linh-vat',
                icon: <PackageOpen className="w-4 h-4 text-[#C6A667]" />,
                title: t('Hộp Mù 8 Linh Vật', '8 Mascot Box'),
                sub: t('Đủ 8 thẻ đổi 150K', 'Collect 8 → 150K Off'),
              },
              {
                to: '/to-doi-diem-danh',
                icon: <Users className="w-4 h-4 text-[#C6A667]" />,
                title: t('Tổ Đội 7 Ngày', 'Squad Streak'),
                sub: t('3–5 người mở Rương x2', '3–5 Friends → 2x Chest'),
              },
              {
                to: '/chem-gia-tap-the',
                icon: <Scissors className="w-4 h-4 text-[#C6A667]" />,
                title: t('Chém Giá Tập Thể', 'Group Slash'),
                sub: t('Rủ bạn chém tới 95K', 'Slash Up to 95K Off'),
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={localePath(item.to)}
                className="group rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] p-3 flex flex-col justify-between gap-1.5 transition-colors shadow-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="w-7 h-7 rounded-lg bg-[#00552B] flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#202020]/40 dark:text-white/40 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#111111] dark:text-[#F8F5EF] leading-snug">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 leading-snug">
                    {item.sub}
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Weekly ROAR Neighbor League Live Standings */}
          <WeeklyNeighborLeagueCard variant="play" />

          {/* Live Weekly Tournament Compact Leaderboard */}
          <WeeklyTournamentHub compact />

          {/* Real F1 Referral Milestone Progress Bar */}
          <ReferralMilestoneBar compact />

          {/* Community Referral & Viral Squad Growth Hub */}
          <CommunityReferralHub
            lang={lang}
            user={user}
            activeGameTitle={lang === 'en' ? currentConfig.title_en : currentConfig.title_vi}
            activeGameSlug={GAME_URL_SLUGS[activeGame]}
            apiFetch={apiFetch}
            onRequireLogin={() => navigate(localePath('/account'))}
            onNotify={showToast}
            onReferralBonusClaimed={() => {
              void loadGamesData();
              void refreshUser();
            }}
          />

          {/* Daily Quests & 6-Slot Coffee Stamp Passport */}
          <RoarDailyQuestPassport compact />

          {/* Integrated 7-Day Daily Check-in Widget */}
          {user && <DailyCheckinGame onRewardClaimed={() => loadGamesData()} />}
        </div>

        {/* Right Column: Live Prize Pool, My Claims Bag & Recent Winners */}
        <aside className={`min-w-0 w-full ${isWideStage ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start' : 'space-y-4 sm:space-y-6'}`}>
          {/* Active Game Prize Pool */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 shadow-sm space-y-4 w-full min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
                <Trophy className="w-4 h-4" />
                <span>{t('Cơ Cấu Phần Thưởng Hiện Tại', 'Live Prize Pool')}</span>
              </div>
              <span className="text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                {currentRewards.filter((r) => r.active).length} {t('phần quà', 'slots')}
              </span>
            </div>

            {loading ? (
              <div className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-4">{t('Đang tải kho quà...', 'Loading prizes...')}</div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {currentRewards
                  .filter((r) => r.active)
                  .map((r) => {
                    const outOfStock = r.stock_total >= 0 && r.stock_remaining <= 0;
                    const chancePct =
                      !outOfStock && activeWeightSum > 0
                        ? Math.max(1, Math.round((Math.max(1, r.weight) / activeWeightSum) * 100))
                        : 0;
                    return (
                      <div
                        key={r.id}
                        className={`p-3 rounded-xl border flex items-center gap-3 ${
                          outOfStock
                            ? 'opacity-50 bg-black/5 dark:bg-white/5 border-transparent'
                            : 'bg-[#F8F5EF]/70 dark:bg-[#0E1512]/80 border-[#202020]/10 dark:border-white/10'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 shrink-0 flex items-center justify-center shadow-xs">
                          {r.reward_type === 'product_gift' && r.gift_image_key ? (
                            <MediaImage imageKey={r.gift_image_key} alt={r.label_vi} className="w-full h-full object-cover" />
                          ) : (
                            (() => {
                              const compactBadge =
                                r.reward_type === 'points'
                                  ? r.reward_value > 0
                                    ? `+${r.reward_value}${lang === 'en' ? '' : 'đ'}`
                                    : lang === 'en'
                                      ? 'PTS'
                                      : 'ĐIỂM'
                                  : r.reward_type === 'voucher_percent'
                                    ? `-${r.reward_value}%`
                                    : r.reward_type === 'voucher_fixed'
                                      ? r.reward_value >= 1000
                                        ? `-${Math.round(r.reward_value / 1000)}K`
                                        : `-${r.reward_value}`
                                      : r.reward_type === 'free_shipping'
                                        ? 'FREE'
                                        : lang === 'en'
                                          ? 'GIFT'
                                          : 'QUÀ';
                              const IconComp =
                                r.reward_type === 'points'
                                  ? Coins
                                  : r.reward_type === 'free_shipping'
                                    ? Truck
                                    : r.reward_type === 'product_gift'
                                      ? Gift
                                      : Ticket;
                              return (
                                <div
                                  className="w-full h-full px-1 py-1 flex flex-col items-center justify-center gap-0.5 text-white text-center select-none"
                                  style={{ backgroundColor: r.color_hex || '#00552B' }}
                                >
                                  <IconComp className="w-4 h-4 shrink-0 opacity-95" />
                                  <span className="text-[9.5px] leading-none font-extrabold tracking-tight whitespace-nowrap">
                                    {compactBadge}
                                  </span>
                                </div>
                              );
                            })()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#111111] dark:text-[#F8F5EF] truncate">
                            {lang === 'en' ? r.label_en : r.label_vi}
                          </div>
                          <div className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                            {r.reward_type === 'product_gift'
                              ? lang === 'en'
                                ? r.gift_product_name_en || r.description_en
                                : r.gift_product_name_vi || r.description_vi
                              : lang === 'en'
                                ? r.description_en
                                : r.description_vi}
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-[11px] font-extrabold text-[#00552B] dark:text-[#C6A667]">
                            {outOfStock ? t('Hết', 'Sold out') : `~${chancePct}%`}
                          </div>
                          {r.stock_total >= 0 && (
                            <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                              {r.stock_remaining}/{r.stock_total}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* My Won Rewards & Physical Gifts Bag */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#C6A667]/35 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#8C6D32] dark:text-[#C6A667]">
                <Ticket className="w-4 h-4" />
                <span>{t('Túi Quà & Mã Thưởng Của Tôi', 'My Won Gifts & Vouchers')}</span>
              </div>
              {user && (
                <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {myClaims.length}
                </span>
              )}
            </div>

            {!user ? (
              <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] text-center space-y-3">
                <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  {t(
                    'Đăng nhập tài khoản thành viên ROAR CLUB để lưu tự động mọi mã giảm giá, điểm thưởng và sản phẩm trúng từ mini-game.',
                    'Sign in to your ROAR CLUB account to store all won coffee gifts, points, and single-use vouchers.'
                  )}
                </p>
                <Link
                  to={localePath('/account')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold"
                >
                  <span>{t('Đăng nhập ngay', 'Sign In Now')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : myClaims.length === 0 ? (
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 py-3 text-center">
                {t('Bạn chưa có phần thưởng mini-game nào. Hãy quay Vòng Quay hoặc chơi ngay bên trái!', 'No game rewards yet. Play any game on the left to win!')}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {myClaims.map((cl) => {
                  const isRedeemable =
                    cl.status === 'active' &&
                    (cl.reward_type === 'product_gift' ||
                      cl.reward_type === 'voucher_percent' ||
                      cl.reward_type === 'voucher_fixed' ||
                      cl.reward_type === 'free_shipping');
                  const codeToUse = cl.promo_code || cl.claim_code;
                  return (
                    <div
                      key={cl.id}
                      className="p-3 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/75 dark:bg-[#0E1512]/80 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111111] dark:text-[#F8F5EF]">
                            {lang === 'en' ? cl.reward_label_en : cl.reward_label_vi}
                          </div>
                          {cl.reward_type === 'product_gift' && (cl.gift_product_name_vi || cl.gift_product_name_en) && (
                            <div className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                              🎁 {lang === 'en' ? cl.gift_product_name_en : cl.gift_product_name_vi}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase whitespace-nowrap ${
                            cl.status === 'active'
                              ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#C6A667]'
                              : cl.status === 'fulfilled'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-black/10 dark:bg-white/10 text-[#202020]/60 dark:text-white/60'
                          }`}
                        >
                          {cl.status === 'active'
                            ? t('Sẵn sàng dùng', 'Ready')
                            : cl.status === 'redeemed'
                              ? t('Đã gắn đơn', 'In Order')
                              : cl.status === 'fulfilled'
                                ? t('Đã nhận', 'Credited')
                                : cl.status}
                        </span>
                      </div>

                      {cl.reward_type !== 'points' && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 min-w-0">
                          <code className="px-2 py-1 rounded bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 font-mono text-[11px] font-bold text-[#111111] dark:text-[#C6A667] break-all">
                            {codeToUse}
                          </code>
                          {isRedeemable && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyCode(codeToUse)}
                                className="px-2.5 py-1 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                              >
                                {copiedCode === codeToUse ? <Check className="w-3 h-3 text-[#00552B]" /> : <Copy className="w-3 h-3" />}
                                <span>{t('Copy', 'Copy')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyToCheckout(codeToUse)}
                                className="px-2.5 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{t('Dùng ngay', 'Apply')}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Anonymized Recent Winners */}
          {recentWinners.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#00552B] dark:text-[#C6A667]">
                <Award className="w-4 h-4" />
                <span>{t('Bảng Vàng Trúng Thưởng Gần Đây', 'Recent Member Wins')}</span>
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {recentWinners.map((w) => (
                  <div
                    key={w.id}
                    className="text-xs flex items-center justify-between gap-2 py-1.5 border-b border-[#202020]/5 dark:border-white/5 last:border-none"
                  >
                    <span className="font-semibold text-[#111111] dark:text-[#F8F5EF] truncate">
                      {w.display_name}
                    </span>
                    <span className="text-[#00552B] dark:text-[#C6A667] font-bold truncate max-w-[180px]">
                      {lang === 'en' ? w.reward_label_en : w.reward_label_vi}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Explore Interlinks & Quick Coffee Utilities */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
        <EcosystemInterlinkHub context="explore" currentId="play" />
      </div>

      {/* Win Result Celebration Modal */}
      {resultModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <FireworksOverlay active={!resultModal.isDemo && graphicsMode !== 'minimal'} withSound={!sfxMuted} />
          <div className="bg-white dark:bg-[#16221C] border-2 border-[#C6A667]/65 rounded-2xl max-w-md w-full max-h-[90svh] overflow-y-auto p-4 sm:p-6 shadow-[0_24px_60px_-12px_rgba(198,166,103,0.45)] space-y-3.5 sm:space-y-5 relative z-30">
            <button
              type="button"
              onClick={() => setResultModal(null)}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2 sm:space-y-3">
              <div className="flex justify-center">
                <AdaptiveLogo variant="horizontal" surface="auto" darkTone="gold" size="2xs" />
              </div>
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#00552B] text-[#C6A667] flex items-center justify-center mx-auto shadow-lg">
                {resultModal.reward.reward_type === 'product_gift' ? (
                  <Gift className="w-6 h-6 sm:w-8 sm:h-8" />
                ) : (
                  <Sparkles className="w-6 h-6 sm:w-8 sm:h-8" />
                )}
              </div>
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8C6D32] dark:text-[#C6A667]">
                {resultModal.isDemo
                  ? t('KẾT QUẢ CHƠI THỬ (DEMO)', 'DEMO RESULT PREVIEW')
                  : t('CHÚC MỪNG BẠN ĐÃ TRÚNG THƯỞNG', 'CONGRATULATIONS! YOU WON')}
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F8F5EF]">
                {lang === 'en' ? resultModal.reward.label_en : resultModal.reward.label_vi}
              </h3>
              <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                {lang === 'en' ? resultModal.reward.description_en : resultModal.reward.description_vi}
              </p>

              {resultModal.reward.reward_type === 'product_gift' && resultModal.reward.gift_image_key && (
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#C6A667]/30 flex items-center gap-3 text-left">
                  <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-white">
                    <MediaImage
                      imageKey={resultModal.reward.gift_image_key}
                      alt={resultModal.reward.gift_product_name_vi || resultModal.reward.label_vi}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111111] dark:text-[#F8F5EF]">
                      {lang === 'en' ? resultModal.reward.gift_product_name_en : resultModal.reward.gift_product_name_vi}
                    </div>
                    <div className="text-[11px] text-[#00552B] dark:text-[#C6A667]">
                      {resultModal.reward.gift_product_variant || t('Quà tặng miễn phí kèm đơn', 'Complimentary gift with order')}
                    </div>
                  </div>
                </div>
              )}

              {resultModal.score && resultModal.score > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-xs font-bold tabular-nums">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>
                    {t(`Thành tích: ${resultModal.score} điểm`, `Score: ${resultModal.score} pts`)}
                  </span>
                </div>
              )}

              {!resultModal.isDemo && resultModal.claimCode && resultModal.reward.reward_type !== 'points' && (
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-dashed border-[#00552B]/40 dark:border-[#C6A667]/40 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {t('Mã Quà Tặng / Voucher Của Bạn', 'Your Reward Code')}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <code className="font-mono text-base font-extrabold text-[#00552B] dark:text-[#C6A667]">
                      {resultModal.claimCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(resultModal.claimCode!)}
                      className="p-1.5 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 cursor-pointer"
                      aria-label="Copy"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {(() => {
              const matchedGameMeta = gameMetaList.find((g) => g.key === (resultModal.gameKey || activeGame));
              const gameTitle = matchedGameMeta
                ? lang === 'en'
                  ? matchedGameMeta.shortEn
                  : matchedGameMeta.shortVi
                : 'ROAR COFFEE Play & Win';
              const rewardLabel = lang === 'en' ? resultModal.reward.label_en : resultModal.reward.label_vi;
              const scoreSnippet =
                resultModal.score && resultModal.score > 0
                  ? lang === 'en'
                    ? ` (Score: ${resultModal.score} pts)`
                    : ` (Đạt ${resultModal.score} điểm)`
                  : '';
              const modalGameKey = resultModal.gameKey || activeGame;
              const shareUrl = buildCanonicalShareUrl(localePath(`/play/${GAME_URL_SLUGS[modalGameKey]}`));
              const shareText =
                lang === 'en'
                  ? `I just played ${gameTitle} at ROAR COFFEE®${scoreSnippet} and won: ${rewardLabel}! Try your luck today.`
                  : `Mình vừa chơi ${gameTitle} tại ROAR COFFEE®${scoreSnippet} và trúng: ${rewardLabel}! Vào thử vận may ngay nhé.`;
              const sharePayload = {
                url: shareUrl,
                title: `ROAR COFFEE® — ${gameTitle}`,
                text: shareText,
                hashtags: ['ROARCOFFEE', 'RoarPlayAndWin', 'CaPheVietNam'],
              };

              return (
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-center text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {t('Khoe chiến tích & nhận lộc cùng bạn bè', 'Share your score & winnings')}
                  </div>
                  <SocialShareBar
                    lang={lang}
                    label=""
                    variant="grid"
                    payload={sharePayload}
                    onNotify={(msg) => {
                      setShareCopied(true);
                      showToast(msg);
                      window.setTimeout(() => setShareCopied(false), 2500);
                    }}
                  />
                  {shareCopied && (
                    <p className="text-[11px] text-center font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {t('Đã sẵn sàng dán lên mạng xã hội!', 'Ready to paste on social media!')}
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {resultModal.isDemo ? (
                <button
                  type="button"
                  onClick={() => {
                    setResultModal(null);
                    navigate(localePath('/account'));
                  }}
                  className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer"
                >
                  {t('Đăng nhập ngay để Nhận Quà Thật →', 'Sign In to Claim Real Rewards →')}
                </button>
              ) : resultModal.claimCode && resultModal.reward.reward_type !== 'points' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleApplyToCheckout(resultModal.claimCode!)}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{t('Áp dụng vào Thanh toán', 'Apply at Checkout')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultModal(null)}
                    className="py-3 px-4 rounded-xl border border-[#202020]/15 dark:border-white/15 text-sm font-bold cursor-pointer"
                  >
                    {t('Chơi tiếp', 'Keep Playing')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setResultModal(null)}
                  className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer"
                >
                  {t('Tuyệt vời! Chơi tiếp', 'Awesome! Continue')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Stage Clear Victory Modal (4 Difficulties × 10 Stages) */}
      <FireworksOverlay active={stageFireworksActive} />
      {stageVictoryModal && !resultModal && (
        <StageClearVictoryModal
          lang={lang}
          evaluation={stageVictoryModal}
          onNextStage={() => {
            const nextSt = Math.min(10, stageVictoryModal.stage + 1);
            setStageVictoryModal(null);
            handleSelectCampaignStage(nextSt);
          }}
          onReplay={() => {
            setStageVictoryModal(null);
            resetGamePauseState();
            setGameResetNonce((n) => n + 1);
          }}
          onClose={() => setStageVictoryModal(null)}
        />
      )}

      {/* ROAR Armory, Weapons, Vouchers & Item Shop Modal */}
      <RoarArmoryModal
        open={armoryOpen}
        lang={lang}
        state={armoryState}
        memberApiPoints={user ? userAvailablePts : null}
        activeClaims={myClaims}
        cloudSynced={armoryCloudSynced}
        onClose={() => setArmoryOpen(false)}
        onUpdateState={updateArmoryState}
        onNotify={showToast}
      />
    </div>
  );
};
