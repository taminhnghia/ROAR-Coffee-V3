import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export type CompactTabTone =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'teal'
  | 'orange'
  | 'indigo'
  | 'rose'
  | 'sky'
  | 'slate';

const TAB_TONE_SEQUENCE: CompactTabTone[] = [
  'blue',
  'emerald',
  'amber',
  'violet',
  'teal',
  'orange',
  'indigo',
  'rose',
  'sky',
];

const TAB_TONE_STYLES: Record<
  CompactTabTone,
  {
    underlineActive: string;
    underlineIdle: string;
    segmentedActive: string;
    segmentedIdle: string;
    iconActive: string;
    iconIdle: string;
    countActive: string;
  }
> = {
  blue: {
    underlineActive:
      'border-blue-600 bg-blue-50/90 text-blue-700 font-semibold dark:border-blue-400 dark:bg-blue-950/50 dark:text-blue-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-blue-50/50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-950/30 dark:hover:text-blue-300',
    segmentedActive:
      'bg-blue-600 text-white shadow-xs dark:bg-blue-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-blue-50/80 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300',
    iconActive: 'text-blue-600 dark:text-blue-400',
    iconIdle: 'text-blue-500/80 dark:text-blue-400/80',
    countActive: 'text-blue-700 dark:text-blue-200 font-semibold',
  },
  emerald: {
    underlineActive:
      'border-emerald-600 bg-emerald-50/90 text-emerald-700 font-semibold dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-emerald-50/50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-300',
    segmentedActive:
      'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300',
    iconActive: 'text-emerald-600 dark:text-emerald-400',
    iconIdle: 'text-emerald-500/80 dark:text-emerald-400/80',
    countActive: 'text-emerald-700 dark:text-emerald-200 font-semibold',
  },
  amber: {
    underlineActive:
      'border-amber-600 bg-amber-50/90 text-amber-800 font-semibold dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-amber-50/50 hover:text-amber-800 dark:text-slate-300 dark:hover:bg-amber-950/30 dark:hover:text-amber-300',
    segmentedActive:
      'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950',
    segmentedIdle:
      'text-slate-600 hover:bg-amber-50/80 hover:text-amber-800 dark:text-slate-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300',
    iconActive: 'text-amber-600 dark:text-amber-400',
    iconIdle: 'text-amber-500/85 dark:text-amber-400/80',
    countActive: 'text-amber-800 dark:text-amber-200 font-semibold',
  },
  violet: {
    underlineActive:
      'border-violet-600 bg-violet-50/90 text-violet-700 font-semibold dark:border-violet-400 dark:bg-violet-950/50 dark:text-violet-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-violet-50/50 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/30 dark:hover:text-violet-300',
    segmentedActive:
      'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-violet-50/80 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300',
    iconActive: 'text-violet-600 dark:text-violet-400',
    iconIdle: 'text-violet-500/80 dark:text-violet-400/80',
    countActive: 'text-violet-700 dark:text-violet-200 font-semibold',
  },
  teal: {
    underlineActive:
      'border-teal-600 bg-teal-50/90 text-teal-700 font-semibold dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-teal-50/50 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-teal-950/30 dark:hover:text-teal-300',
    segmentedActive:
      'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-teal-50/80 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-teal-950/40 dark:hover:text-teal-300',
    iconActive: 'text-teal-600 dark:text-teal-400',
    iconIdle: 'text-teal-500/80 dark:text-teal-400/80',
    countActive: 'text-teal-700 dark:text-teal-200 font-semibold',
  },
  orange: {
    underlineActive:
      'border-orange-600 bg-orange-50/90 text-orange-700 font-semibold dark:border-orange-400 dark:bg-orange-950/50 dark:text-orange-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-orange-50/50 hover:text-orange-700 dark:text-slate-300 dark:hover:bg-orange-950/30 dark:hover:text-orange-300',
    segmentedActive:
      'bg-orange-600 text-white shadow-xs dark:bg-orange-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-orange-50/80 hover:text-orange-700 dark:text-slate-300 dark:hover:bg-orange-950/40 dark:hover:text-orange-300',
    iconActive: 'text-orange-600 dark:text-orange-400',
    iconIdle: 'text-orange-500/80 dark:text-orange-400/80',
    countActive: 'text-orange-700 dark:text-orange-200 font-semibold',
  },
  indigo: {
    underlineActive:
      'border-indigo-600 bg-indigo-50/90 text-indigo-700 font-semibold dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-indigo-50/50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300',
    segmentedActive:
      'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300',
    iconActive: 'text-indigo-600 dark:text-indigo-400',
    iconIdle: 'text-indigo-500/80 dark:text-indigo-400/80',
    countActive: 'text-indigo-700 dark:text-indigo-200 font-semibold',
  },
  rose: {
    underlineActive:
      'border-rose-600 bg-rose-50/90 text-rose-700 font-semibold dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-rose-50/50 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-950/30 dark:hover:text-rose-300',
    segmentedActive:
      'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-rose-50/80 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300',
    iconActive: 'text-rose-600 dark:text-rose-400',
    iconIdle: 'text-rose-500/80 dark:text-rose-400/80',
    countActive: 'text-rose-700 dark:text-rose-200 font-semibold',
  },
  sky: {
    underlineActive:
      'border-sky-600 bg-sky-50/90 text-sky-700 font-semibold dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-300',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-sky-50/50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/30 dark:hover:text-sky-300',
    segmentedActive:
      'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-white',
    segmentedIdle:
      'text-slate-600 hover:bg-sky-50/80 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/40 dark:hover:text-sky-300',
    iconActive: 'text-sky-600 dark:text-sky-400',
    iconIdle: 'text-sky-500/80 dark:text-sky-400/80',
    countActive: 'text-sky-700 dark:text-sky-200 font-semibold',
  },
  slate: {
    underlineActive:
      'border-slate-900 bg-slate-100 text-slate-900 font-semibold dark:border-white dark:bg-slate-800 dark:text-white',
    underlineIdle:
      'border-transparent text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white',
    segmentedActive:
      'bg-slate-900 text-white shadow-xs dark:bg-slate-100 dark:text-slate-900',
    segmentedIdle:
      'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
    iconActive: 'text-slate-900 dark:text-white',
    iconIdle: 'text-slate-500 dark:text-slate-400',
    countActive: 'text-slate-900 dark:text-white font-semibold',
  },
};

export interface CompactTabItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string }>;
  iconNode?: React.ReactNode;
  tone?: CompactTabTone;
}

interface CompactTabBarProps<T extends string> {
  items: Array<CompactTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  variant?: 'segmented' | 'underline';
  rightSlot?: React.ReactNode;
  className?: string;
  autoColor?: boolean;
}

export function CompactTabBar<T extends string>({
  items,
  activeId,
  onChange,
  variant = 'underline',
  rightSlot,
  className = '',
  autoColor = true,
}: CompactTabBarProps<T>) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeBtnRef.current) {
      activeBtnRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeId]);

  if (variant === 'segmented') {
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <div className="flex sm:inline-flex items-center gap-1 rounded-xl bg-slate-100/95 p-1 border border-slate-200/90 dark:border-slate-800 dark:bg-slate-900 overflow-x-auto no-scrollbar max-w-full w-full sm:w-auto">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            const tone: CompactTabTone =
              item.tone || (autoColor ? TAB_TONE_SEQUENCE[idx % TAB_TONE_SEQUENCE.length] : 'slate');
            const palette = TAB_TONE_STYLES[tone];
            return (
              <button
                key={item.id}
                ref={active ? activeBtnRef : undefined}
                type="button"
                onClick={() => onChange(item.id)}
                className={`inline-flex min-h-[36px] sm:min-h-[32px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active ? palette.segmentedActive : palette.segmentedIdle
                }`}
              >
                {Icon ? (
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-current' : palette.iconIdle}`}
                  />
                ) : (
                  item.iconNode
                )}
                <span>
                  {item.shortLabel ? (
                    <>
                      <span className="sm:hidden">{item.shortLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono-num text-[11px] tabular-nums ${
                      active ? 'opacity-90 font-semibold' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/85 px-1.5 pt-1 dark:border-slate-800 dark:bg-slate-900/75 ${className}`}
    >
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1">
        {items.map((item, idx) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          const tone: CompactTabTone =
            item.tone || (autoColor ? TAB_TONE_SEQUENCE[idx % TAB_TONE_SEQUENCE.length] : 'slate');
          const palette = TAB_TONE_STYLES[tone];
          return (
            <button
              key={item.id}
              ref={active ? activeBtnRef : undefined}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative inline-flex min-h-[38px] sm:min-h-[36px] items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? palette.underlineActive : palette.underlineIdle
              }`}
            >
              {Icon ? (
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? palette.iconActive : palette.iconIdle
                  }`}
                />
              ) : (
                item.iconNode
              )}
              <span>
                {item.shortLabel ? (
                  <>
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono-num text-[11px] tabular-nums ${
                    active ? palette.countActive : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="shrink-0 pr-1.5 pb-1">{rightSlot}</div>}
    </div>
  );
}

export interface MobilePickerGroup<T extends string> {
  key: string;
  label: string;
  items: Array<{
    id: T;
    label: string;
    subtitle?: string;
    badgeCount?: number;
    icon?: React.ComponentType<{ className?: string }>;
  }>;
}

interface MobileModulePickerProps<T extends string> {
  activeId: T;
  activeLabel: string;
  activeGroupLabel?: string;
  activeSubtitle?: string;
  activeIcon?: React.ComponentType<{ className?: string }>;
  groups: Array<MobilePickerGroup<T>>;
  onSelect: (id: T) => void;
  title?: string;
  searchable?: boolean;
  triggerHint?: string;
}

export function MobileModulePicker<T extends string>({
  activeId,
  activeLabel,
  activeGroupLabel,
  activeSubtitle,
  activeIcon: ActiveIcon,
  groups,
  onSelect,
  title = 'Chọn phân hệ',
  searchable = true,
  triggerHint = 'Đổi',
}: MobileModulePickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.subtitle || '').toLowerCase().includes(q) ||
            g.label.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, query]);

  const totalCount = useMemo(
    () => groups.reduce((acc, g) => acc + g.items.length, 0),
    [groups]
  );

  const mobileGroupHeadingColors = [
    'text-indigo-700 dark:text-indigo-300',
    'text-blue-700 dark:text-blue-300',
    'text-orange-700 dark:text-orange-300',
    'text-sky-700 dark:text-sky-300',
    'text-emerald-700 dark:text-emerald-300',
  ];

  return (
    <div className="md:hidden">
      {/* Sleek single-row mobile trigger (min 52px touch target) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full min-h-[52px] flex items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-white px-3.5 py-2.5 text-left transition-transform active:scale-[0.99] dark:border-indigo-900/70 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3 min-w-0">
          {ActiveIcon && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white dark:bg-indigo-500">
              <ActiveIcon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            {activeGroupLabel && (
              <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                {activeGroupLabel}
              </div>
            )}
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {activeLabel}
            </div>
            {activeSubtitle && !activeGroupLabel && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeSubtitle}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
          <span>{triggerHint}</span>
          <span className="font-mono-num text-[11px] text-indigo-500 dark:text-indigo-400">
            {totalCount}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-indigo-500" />
        </div>
      </button>

      {/* Native Mobile Bottom Sheet Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-h-[82dvh] flex flex-col rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="pt-2.5 pb-1 flex justify-center">
              <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {totalCount} phân hệ sẵn sàng
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng danh sách"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search */}
            {searchable && totalCount > 5 && (
              <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm nhanh phân hệ..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Grouped List */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {filteredGroups.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Không tìm thấy phân hệ phù hợp.
                </div>
              ) : (
                filteredGroups.map((group, gIdx) => (
                  <div key={group.key} className="space-y-1.5">
                    <div
                      className={`px-1 text-[11px] font-bold ${
                        mobileGroupHeadingColors[gIdx % mobileGroupHeadingColors.length]
                      }`}
                    >
                      {group.label}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 overflow-hidden">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = item.id === activeId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelect(item.id);
                              setOpen(false);
                            }}
                            className={`w-full min-h-[52px] flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                              active
                                ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white'
                                : 'bg-white text-slate-800 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {Icon && (
                                <div
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                                  }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{item.label}</div>
                                {item.subtitle && (
                                  <div
                                    className={`text-[11px] truncate ${
                                      active
                                        ? 'text-indigo-100'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {item.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                                <span
                                  className={`font-mono-num text-xs font-bold tabular-nums ${
                                    active
                                      ? 'text-amber-200'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {item.badgeCount}
                                </span>
                              )}
                              {active && <Check className="h-4 w-4 shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface ErpStageStep {
  key: string;
  label: string;
}

interface ErpStagePipelineProps {
  steps: ErpStageStep[];
  currentKey: string;
  rejected?: boolean;
  className?: string;
}

export const ErpStagePipeline: React.FC<ErpStagePipelineProps> = ({
  steps,
  currentKey,
  rejected = false,
  className = '',
}) => {
  const activeIdx = steps.findIndex((s) => s.key === currentKey);
  return (
    <div
      className={`flex items-center gap-1 overflow-x-auto no-scrollbar text-[11px] ${className}`}
      aria-label="Tiến trình trạng thái chứng từ"
    >
      {steps.map((step, idx) => {
        const isCurrent = !rejected && idx === activeIdx;
        const isDone = !rejected && activeIdx >= 0 && idx < activeIdx;
        return (
          <React.Fragment key={step.key}>
            {idx > 0 && (
              <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
                ›
              </span>
            )}
            <span
              className={`whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded font-medium transition-colors ${
                isCurrent
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : isDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {step.label}
            </span>
          </React.Fragment>
        );
      })}
      {rejected && (
        <>
          <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
            ›
          </span>
          <span className="whitespace-nowrap shrink-0 rounded bg-rose-600 px-1.5 py-0.5 font-medium text-white">
            Từ chối
          </span>
        </>
      )}
    </div>
  );
};

