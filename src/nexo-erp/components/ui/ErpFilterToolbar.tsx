import React from 'react';
import {
  Calendar,
  Columns3,
  Layers,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export type ErpViewMode = 'list' | 'kanban' | 'calendar';

export interface ErpFilterOption {
  id: string;
  label: string;
  count?: number;
}

export interface ErpGroupOption {
  id: string;
  label: string;
}

interface ErpFilterToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder?: string;
  filters?: ErpFilterOption[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
  groupOptions?: ErpGroupOption[];
  activeGroupBy?: string;
  onGroupByChange?: (id: string) => void;
  viewModes?: ErpViewMode[];
  activeView?: ErpViewMode;
  onViewChange?: (mode: ErpViewMode) => void;
  rightSlot?: React.ReactNode;
}

const VIEW_META: Record<
  ErpViewMode,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  list: { label: 'Danh sách', icon: List },
  kanban: { label: 'Kanban', icon: Columns3 },
  calendar: { label: 'Lịch', icon: Calendar },
};

export const ErpFilterToolbar: React.FC<ErpFilterToolbarProps> = ({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Lọc nhanh chứng từ...',
  filters = [],
  activeFilter,
  onFilterChange,
  groupOptions = [],
  activeGroupBy,
  onGroupByChange,
  viewModes = [],
  activeView,
  onViewChange,
  rightSlot,
}) => {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-2.5 space-y-2 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Search Input */}
        <div className="relative min-w-[200px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Xóa từ khóa lọc"
              className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Right Controls: Group By + View Switcher + Optional Slot */}
        <div className="flex flex-wrap items-center gap-1.5">
          {groupOptions.length > 0 && onGroupByChange && (
            <div className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
              <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="hidden sm:inline text-[11px] text-slate-400">Nhóm:</span>
              <select
                value={activeGroupBy || 'none'}
                onChange={(e) => onGroupByChange(e.target.value)}
                aria-label="Nhóm dữ liệu theo"
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer dark:text-slate-200"
              >
                {groupOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {viewModes.length > 1 && onViewChange && activeView && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {viewModes.map((mode) => {
                const Icon = VIEW_META[mode].icon;
                const active = activeView === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onViewChange(mode)}
                    title={`Chế độ xem ${VIEW_META[mode].label}`}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{VIEW_META[mode].label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {rightSlot}
        </div>
      </div>

      {/* Quick Filter Chips (Single horizontal scrollable strip, zero clutter) */}
      {filters.length > 0 && onFilterChange && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-slate-400 mr-0.5" />
          {filters.map((f) => {
            const isSelected = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterChange(f.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{f.label}</span>
                {typeof f.count === 'number' && (
                  <span
                    className={`font-mono-num text-[10px] tabular-nums ${
                      isSelected ? 'opacity-80' : 'text-slate-400'
                    }`}
                  >
                    {f.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
