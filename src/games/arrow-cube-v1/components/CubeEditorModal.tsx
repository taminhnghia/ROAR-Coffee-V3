import React, { useMemo, useState } from 'react';
import {
  X,
  Dices,
  Play,
  Bookmark,
  Share2,
  Check,
  Trash2,
  Download,
  Orbit,
  OctagonAlert,
  FastForward,
  CornerUpRight,
  MoveUpRight,
  Box,
  Minus,
  Plus,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { CustomLevelConfig, CustomShapeId } from '../types/game';
import {
  decodeCustomLevelConfig,
  encodeCustomLevelConfig,
  generateCustomPuzzle,
} from '../game/levelGenerator';

const SAVED_CUBES_KEY = 'arrow_puzzle_custom_cubes_v1';

interface SavedCustomCube extends CustomLevelConfig {
  id: string;
  savedAt: number;
}

function loadSavedCubes(): SavedCustomCube[] {
  try {
    const raw = localStorage.getItem(SAVED_CUBES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 12);
  } catch {
    return [];
  }
}

function persistSavedCubes(list: SavedCustomCube[]): void {
  try {
    localStorage.setItem(SAVED_CUBES_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore quota errors
  }
}

const SHAPE_OPTIONS: { id: CustomShapeId; label: string; sizeHint: string }[] = [
  { id: 'cube3', label: '3×3', sizeHint: '3×3×3' },
  { id: 'cube4', label: '4×4', sizeHint: '4×4×4' },
  { id: 'cube5', label: '5×5', sizeHint: '5×5×5' },
  { id: 'cube6', label: '6×6', sizeHint: '6×6×6' },
  { id: 'lshape', label: 'L-Block', sizeHint: '5×4×4' },
  { id: 'tarch', label: 'T-Arch', sizeHint: '5×5×4' },
  { id: 'frame', label: 'Frame', sizeHint: '5×5×5' },
  { id: 'cross', label: '3D Cross', sizeHint: '5×5×5' },
];

interface CubeEditorModalProps {
  t: Translations;
  onPlayCustom: (config: CustomLevelConfig) => void;
  onClose: () => void;
}

export const CubeEditorModal: React.FC<CubeEditorModalProps> = ({
  t,
  onPlayCustom,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomLevelConfig>(() => ({
    id: `draft-${Date.now()}`,
    name: 'Prism Lab #1',
    shape: 'cube4',
    seed: Math.floor(100000 + Math.random() * 899999),
    stopCount: 2,
    redirectCount: 4,
    portalPairs: 1,
    railCount: 3,
    multiHeadDensity: 'medium',
  }));

  const [savedCubes, setSavedCubes] = useState<SavedCustomCube[]>(() => loadSavedCubes());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState(false);

  const previewPuzzle = useMemo(() => generateCustomPuzzle(draft), [draft]);

  const activeCounts = useMemo(() => {
    const stops = previewPuzzle.obstacles.filter((o) => o.type === 'stop').length;
    const dirs = previewPuzzle.obstacles.filter(
      (o) => o.type === 'redirect' || o.type === 'spinner' || o.type === 'reflect'
    ).length;
    const portalPairs = Math.floor(
      previewPuzzle.obstacles.filter((o) => o.type === 'portal').length / 2
    );
    const rails = previewPuzzle.edgeRails.length;
    return { stops, dirs, portalPairs, rails, arrows: previewPuzzle.arrows.length };
  }, [previewPuzzle]);

  const handleCopyShareLink = (cfg: CustomLevelConfig, key: string) => {
    const code = encodeCustomLevelConfig(cfg);
    const url = `${window.location.origin}${window.location.pathname}?custom=${encodeURIComponent(code)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleSaveDraft = () => {
    const entry: SavedCustomCube = {
      ...draft,
      name: draft.name.trim() || 'Custom Cube',
      id: `${Date.now()}-${Math.floor(Math.random() * 999)}`,
      savedAt: Date.now(),
    };
    const next = [entry, ...savedCubes].slice(0, 12);
    setSavedCubes(next);
    persistSavedCubes(next);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedCubes.filter((c) => c.id !== id);
    setSavedCubes(next);
    persistSavedCubes(next);
  };

  const handleImport = () => {
    const raw = importInput.trim();
    if (!raw) return;
    let code = raw;
    try {
      if (raw.includes('custom=')) {
        const idx = raw.indexOf('custom=');
        const tail = raw.slice(idx + 7).split('&')[0];
        code = decodeURIComponent(tail);
      }
    } catch {
      // fallback to raw
    }
    const decoded = decodeCustomLevelConfig(code);
    if (!decoded) {
      setImportError(true);
      window.setTimeout(() => setImportError(false), 2200);
      return;
    }
    setImportError(false);
    setDraft(decoded);
    setImportInput('');
  };

  const updateCount = (
    field: 'stopCount' | 'redirectCount' | 'portalPairs' | 'railCount',
    delta: number,
    min: number,
    max: number
  ) => {
    setDraft((prev) => ({
      ...prev,
      [field]: Math.max(min, Math.min(max, prev[field] + delta)),
    }));
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {t.editorTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.editorSubtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Name & Seed Row */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t.editorNameLabel}
              </label>
              <input
                type="text"
                maxLength={28}
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:w-44">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Seed #{draft.seed}
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    seed: Math.floor(100000 + Math.random() * 899999),
                  }))
                }
                className="flex h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                <Dices className="h-4 w-4" />
                <span>{t.editorReroll}</span>
              </button>
            </div>
          </div>

          {/* 3D Polycube Shape Picker */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t.editorShapeLabel}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {SHAPE_OPTIONS.map((opt) => {
                const selected = draft.shape === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, shape: opt.id }))}
                    className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="text-xs font-bold">{opt.label}</span>
                    <span className="mt-0.5 font-mono-tabular text-[10px] opacity-70">
                      {opt.sizeHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Mechanics Steppers */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {
                label: t.mechStop,
                field: 'stopCount' as const,
                val: draft.stopCount,
                max: 6,
                icon: <OctagonAlert className="h-3.5 w-3.5 text-rose-500" />,
              },
              {
                label: t.mechRedirect,
                field: 'redirectCount' as const,
                val: draft.redirectCount,
                max: 8,
                icon: <FastForward className="h-3.5 w-3.5 text-sky-500" />,
              },
              {
                label: t.editorPortalPairs,
                field: 'portalPairs' as const,
                val: draft.portalPairs,
                max: 2,
                icon: <Orbit className="h-3.5 w-3.5 text-cyan-500" />,
              },
              {
                label: t.mechEdgeRail,
                field: 'railCount' as const,
                val: draft.railCount,
                max: 8,
                icon: <CornerUpRight className="h-3.5 w-3.5 text-amber-500" />,
              },
            ].map((item) => (
              <div
                key={item.field}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => updateCount(item.field, -1, 0, item.max)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.val}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCount(item.field, 1, 0, item.max)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Multi-Head Density */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t.editorMultiHead}
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
              {(
                [
                  { id: 'low', label: t.densityLow },
                  { id: 'medium', label: t.densityMed },
                  { id: 'high', label: t.densityHigh },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, multiHeadDensity: opt.id }))}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    draft.multiHeadDensity === opt.id
                      ? 'bg-white dark:bg-[#161B22] text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Verified Solvable Summary */}
          <div className="rounded-xl border border-cyan-200/80 dark:border-cyan-800/60 bg-cyan-50/70 dark:bg-cyan-950/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-800 dark:text-cyan-200">
                <Box className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span>{previewPuzzle.gridSummary}</span>
                <span>·</span>
                <span className="flex items-center gap-1 font-mono-tabular text-fuchsia-700 dark:text-fuchsia-300">
                  <MoveUpRight className="h-3.5 w-3.5" />
                  {activeCounts.arrows} {t.arrowsCountLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {activeCounts.stops > 0 && <span>STOP ×{activeCounts.stops}</span>}
                {activeCounts.dirs > 0 && <span>DIR ×{activeCounts.dirs}</span>}
                {activeCounts.portalPairs > 0 && <span>PORTAL ×{activeCounts.portalPairs}</span>}
                {activeCounts.rails > 0 && <span>RAIL ×{activeCounts.rails}</span>}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onPlayCustom(draft);
                onClose();
              }}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{t.editorPlayNow}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {justSaved ? <Check className="h-4 w-4 text-emerald-500" /> : <Bookmark className="h-4 w-4" />}
              <span>{justSaved ? t.editorSaved : t.editorSave}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyShareLink(draft, 'draft')}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'draft' ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Share2 className="h-4 w-4 text-cyan-500" />
              )}
              <span>{copiedKey === 'draft' ? t.editorLinkCopied : t.editorCopyLink}</span>
            </button>
          </div>

          {/* Import Friend Code / Link */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder={t.editorImportPlaceholder}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleImport}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.editorImportBtn}</span>
              </button>
            </div>
            {importError && (
              <p className="mt-1 text-xs font-medium text-rose-500">{t.editorImportError}</p>
            )}
          </div>

          {/* Saved Custom Cubes List */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.editorSavedList} ({savedCubes.length})
            </h3>
            {savedCubes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-4 py-4 text-center text-xs text-slate-400">
                {t.editorNoSaved}
              </p>
            ) : (
              <div className="space-y-2">
                {savedCubes.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {item.shape.toUpperCase()} · STOP {item.stopCount} · DIR {item.redirectCount} · PORTAL {item.portalPairs}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onPlayCustom(item);
                          onClose();
                        }}
                        className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{t.playNow}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(item, item.id)}
                        title={t.editorCopyLink}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {copiedKey === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
