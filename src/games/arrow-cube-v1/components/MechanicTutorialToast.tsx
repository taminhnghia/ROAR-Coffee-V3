import React from 'react';
import {
  ArrowLeftRight,
  GitFork,
  FastForward,
  OctagonAlert,
  CornerUpRight,
  Snowflake,
  KeyRound,
  RefreshCw,
  Repeat,
  ChevronsLeftRight,
  Orbit,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { MechanicTutorialId } from '../types/game';

interface MechanicTutorialToastProps {
  t: Translations;
  mechanic: MechanicTutorialId;
  onDismiss: () => void;
}

export const MechanicTutorialToast: React.FC<MechanicTutorialToastProps> = ({
  t,
  mechanic,
  onDismiss,
}) => {
  const getMeta = () => {
    switch (mechanic) {
      case 'dual':
        return {
          title: t.mechDualArrow,
          desc: t.tutDualDesc,
          icon: <ArrowLeftRight className="h-4 w-4 text-cyan-500" />,
          accent: 'border-cyan-400/60 dark:border-cyan-500/40',
        };
      case 'triple':
        return {
          title: t.mechTripleArrow,
          desc: t.tutTripleDesc,
          icon: <GitFork className="h-4 w-4 text-orange-500" />,
          accent: 'border-orange-400/60 dark:border-orange-500/40',
        };
      case 'redirect':
        return {
          title: t.mechRedirect,
          desc: t.tutRedirectDesc,
          icon: <FastForward className="h-4 w-4 text-sky-500" />,
          accent: 'border-sky-400/60 dark:border-sky-500/40',
        };
      case 'spinner':
        return {
          title: t.mechSpinner,
          desc: t.tutSpinnerDesc,
          icon: <RefreshCw className="h-4 w-4 text-fuchsia-500" />,
          accent: 'border-fuchsia-400/60 dark:border-fuchsia-500/40',
        };
      case 'reflect':
        return {
          title: t.mechReflect,
          desc: t.tutReflectDesc,
          icon: <Repeat className="h-4 w-4 text-orange-500" />,
          accent: 'border-orange-400/60 dark:border-orange-500/40',
        };
      case 'portal':
        return {
          title: t.mechPortal,
          desc: t.tutPortalDesc,
          icon: <Orbit className="h-4 w-4 text-cyan-500" />,
          accent: 'border-indigo-400/70 dark:border-cyan-500/50',
        };
      case 'stop':
        return {
          title: t.mechStop,
          desc: t.tutStopDesc,
          icon: <OctagonAlert className="h-4 w-4 text-rose-500" />,
          accent: 'border-rose-400/60 dark:border-rose-500/40',
        };
      case 'edgeRail':
        return {
          title: t.mechEdgeRail,
          desc: t.tutEdgeRailDesc,
          icon: <CornerUpRight className="h-4 w-4 text-amber-500" />,
          accent: 'border-amber-400/60 dark:border-amber-500/40',
        };
      case 'faceRail':
        return {
          title: t.mechFaceRail,
          desc: t.tutFaceRailDesc,
          icon: <ChevronsLeftRight className="h-4 w-4 text-yellow-500" />,
          accent: 'border-yellow-400/60 dark:border-yellow-500/40',
        };
      case 'frozen':
        return {
          title: t.mechFrozen,
          desc: t.tutFrozenDesc,
          icon: <Snowflake className="h-4 w-4 text-sky-400" />,
          accent: 'border-sky-300/80 dark:border-sky-500/50',
        };
      case 'keyLock':
      default:
        return {
          title: t.mechKeyLock,
          desc: t.tutKeyLockDesc,
          icon: <KeyRound className="h-4 w-4 text-amber-500" />,
          accent: 'border-amber-400/70 dark:border-amber-500/50',
        };
    }
  };

  const meta = getMeta();

  return (
    <div className="pointer-events-none absolute bottom-[calc(9rem+env(safe-area-inset-bottom))] sm:bottom-28 left-1/2 z-30 w-[min(460px,92%)] -translate-x-1/2">
      <div
        className={`pointer-events-auto flex items-center gap-2.5 sm:gap-3 rounded-xl border bg-white dark:bg-[#161B22] px-3 py-2.5 sm:px-4 sm:py-3 shadow-lg ${meta.accent}`}
      >
        <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
          {meta.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {meta.title}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
            {meta.desc}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          {t.tutGotIt}
        </button>
      </div>
    </div>
  );
};
