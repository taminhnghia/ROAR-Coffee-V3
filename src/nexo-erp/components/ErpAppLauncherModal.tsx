import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  Folder,
  Grid2x2,
  Info,
  LayoutGrid,
  List,
  Lock,
  MoreVertical,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { ErpIndustryPreset, ErpModulesConfig } from '../types/erpTypes';
import { memberAuthFetch } from '../utils/memberAuth';
import {
  APP_STORE_CATEGORIES,
  ERP_APP_STORE_CATALOG,
  INDUSTRY_PRESET_CARDS,
  type AppIconTone,
  type AppStoreCategoryId,
  type ErpAppStoreItem,
  type ErpLauncherTarget,
} from '../data/erpAppStoreCatalog';

export type { ErpLauncherTarget };

interface ErpAppLauncherModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTarget: (target: ErpLauncherTarget) => void;
  config: ErpModulesConfig;
  onConfigUpdated: (next: ErpModulesConfig) => void;
  canConfigure: boolean;
}

const ICON_TONE_STYLES: Record<AppIconTone, string> = {
  indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
  blue: 'bg-blue-50 text-blue-600 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  amber: 'bg-amber-50 text-amber-600 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  teal: 'bg-teal-50 text-teal-600 border-teal-200/80 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/70',
  violet: 'bg-violet-50 text-violet-600 border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
  orange: 'bg-orange-50 text-orange-600 border-orange-200/80 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70',
  rose: 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  sky: 'bg-sky-50 text-sky-600 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

const DEFAULT_INSTALLED_EXTRA_APPS: string[] = ERP_APP_STORE_CATALOG.filter(
  (item) => item.extraAppKey && item.defaultInstalled
).map((item) => item.extraAppKey as string);

const PAGE_SIZE = 24;

export const ErpAppLauncherModal: React.FC<ErpAppLauncherModalProps> = ({
  open,
  onClose,
  onSelectTarget,
  config,
  onConfigUpdated,
  canConfigure,
}) => {
  const [section, setSection] = useState<'apps' | 'industries'>('apps');
  const [categoryFilter, setCategoryFilter] = useState<AppStoreCategoryId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'installed' | 'available'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'official' | 'connector'>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [busyPresetId, setBusyPresetId] = useState<ErpIndustryPreset | null>(null);
  const [openMenuAppId, setOpenMenuAppId] = useState<string | null>(null);
  const [confirmUninstallId, setConfirmUninstallId] = useState<string | null>(null);
  const [detailApp, setDetailApp] = useState<ErpAppStoreItem | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setOpenMenuAppId(null);
      setConfirmUninstallId(null);
      setDetailApp(null);
      setFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailApp) {
          setDetailApp(null);
        } else if (openMenuAppId) {
          setOpenMenuAppId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, detailApp, openMenuAppId]);

  useEffect(() => {
    setPage(1);
  }, [categoryFilter, statusFilter, kindFilter, search, section]);

  const disabledSet = useMemo(
    () => new Set(config.disabledModules || []),
    [config.disabledModules]
  );

  const installedExtraSet = useMemo(
    () =>
      new Set(
        Array.isArray(config.installedExtraApps)
          ? config.installedExtraApps
          : DEFAULT_INSTALLED_EXTRA_APPS
      ),
    [config.installedExtraApps]
  );

  const isAppInstalled = (app: ErpAppStoreItem): boolean => {
    if (app.toggleKey) {
      return !disabledSet.has(app.toggleKey);
    }
    if (app.extraAppKey) {
      return installedExtraSet.has(app.extraAppKey);
    }
    return true;
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ERP_APP_STORE_CATALOG.length };
    for (const app of ERP_APP_STORE_CATALOG) {
      counts[app.category] = (counts[app.category] || 0) + 1;
    }
    return counts;
  }, []);

  const installedTotalCount = useMemo(
    () => ERP_APP_STORE_CATALOG.filter((app) => isAppInstalled(app)).length,
    [disabledSet, installedExtraSet]
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ERP_APP_STORE_CATALOG.filter((app) => {
      if (categoryFilter !== 'all' && app.category !== categoryFilter) return false;
      const installed = isAppInstalled(app);
      if (statusFilter === 'installed' && !installed) return false;
      if (statusFilter === 'available' && installed) return false;
      if (kindFilter !== 'all' && app.kind !== kindFilter) return false;
      if (!q) return true;
      const catLabel =
        APP_STORE_CATEGORIES.find((c) => c.id === app.category)?.label.toLowerCase() || '';
      return (
        app.name.toLowerCase().includes(q) ||
        app.subtitle.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.moduleCode.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [categoryFilter, statusFilter, kindFilter, search, disabledSet, installedExtraSet]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedApps = filteredApps.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = filteredApps.length === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(filteredApps.length, startIdx + PAGE_SIZE);

  const persistModulesConfig = async (
    nextDisabled: string[],
    nextExtraApps: string[],
    nextPreset: ErpIndustryPreset,
    successMsg: string
  ) => {
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/modules-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: nextPreset,
          disabledModules: nextDisabled,
          installedExtraApps: nextExtraApps,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          kind: 'err',
          text: data.error || 'Không thể cập nhật trạng thái ứng dụng.',
        });
        return false;
      }
      if (data.config) onConfigUpdated(data.config);
      setFeedback({ kind: 'ok', text: successMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ khi lưu cấu hình ứng dụng.' });
      return false;
    }
  };

  const handleInstallOrUninstall = async (app: ErpAppStoreItem, install: boolean) => {
    if (!canConfigure) {
      setFeedback({
        kind: 'err',
        text: 'Tài khoản hoặc vai trò hiện tại không có quyền Cài đặt / Gỡ phân hệ (Sửa Cấu hình).',
      });
      return;
    }
    if (!install && app.toggleKey === 'system_setup') {
      setFeedback({
        kind: 'err',
        text: 'Không thể gỡ phân hệ lõi Cấu hình Hệ thống (Master Setup).',
      });
      return;
    }

    setBusyAppId(app.id);
    setOpenMenuAppId(null);
    setConfirmUninstallId(null);

    const nextDisabled = new Set(config.disabledModules || []);
    const nextExtra = new Set(
      Array.isArray(config.installedExtraApps)
        ? config.installedExtraApps
        : DEFAULT_INSTALLED_EXTRA_APPS
    );

    if (app.toggleKey) {
      if (install) {
        nextDisabled.delete(app.toggleKey);
      } else {
        nextDisabled.add(app.toggleKey);
      }
    } else if (app.extraAppKey) {
      if (install) {
        nextExtra.add(app.extraAppKey);
      } else {
        nextExtra.delete(app.extraAppKey);
      }
    }

    await persistModulesConfig(
      Array.from(nextDisabled),
      Array.from(nextExtra),
      config.preset || 'all',
      install
        ? `Đã cài đặt ứng dụng "${app.name}" vào hệ thống ROAR ERP.`
        : `Đã gỡ cài đặt ứng dụng "${app.name}".`
    );
    setBusyAppId(null);
  };

  const handleApplyIndustryPreset = async (presetId: ErpIndustryPreset) => {
    if (!canConfigure) {
      setFeedback({
        kind: 'err',
        text: 'Vai trò hiện tại không có quyền thay đổi gói ngành nghề.',
      });
      return;
    }
    const presetDef = INDUSTRY_PRESET_CARDS.find((p) => p.id === presetId);
    if (!presetDef) return;
    setBusyPresetId(presetId);
    const nextExtra = ERP_APP_STORE_CATALOG.filter(
      (a) => a.extraAppKey && a.industries.includes(presetId) && a.defaultInstalled !== false
    ).map((a) => a.extraAppKey as string);

    await persistModulesConfig(
      [...presetDef.disabledModules],
      nextExtra,
      presetId,
      `Đã áp dụng gói ngành nghề "${presetDef.name}".`
    );
    setBusyPresetId(null);
  };

  const handleOpenApp = (app: ErpAppStoreItem) => {
    onSelectTarget(app.target);
    onClose();
  };

  if (!open) return null;

  const activeCategoryLabel =
    categoryFilter === 'all'
      ? 'Tất cả danh mục'
      : APP_STORE_CATEGORIES.find((c) => c.id === categoryFilter)?.label || 'Ứng dụng';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kho Ứng dụng ROAR ERP"
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] sm:h-[90vh] w-full max-w-[1400px] flex-col overflow-hidden sm:rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shadow-2xl"
        onClick={(e) => {
          e.stopPropagation();
          if (openMenuAppId) setOpenMenuAppId(null);
        }}
      >
        {/* ================= TOP CONTROL BAR (ODOO APP STORE STYLE) ================= */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 shrink-0">
          {/* Left: Brand & Section Title */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Grid2x2 className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2">
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                Ứng dụng
              </h2>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {installedTotalCount}/{ERP_APP_STORE_CATALOG.length} đang cài đặt
              </span>
            </div>
          </div>

          {/* Center: Search Input with Interactive Filter Chips */}
          <div className="order-3 sm:order-2 flex-1 min-w-[260px] max-w-2xl">
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />

              {/* Active removable filter tokens (interactive buttons) */}
              {kindFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setKindFilter('all')}
                  className="inline-flex items-center gap-1 rounded bg-indigo-50 dark:bg-indigo-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 whitespace-nowrap"
                >
                  <Filter className="h-2.5 w-2.5" />
                  {kindFilter === 'official' ? 'Ứng dụng chính thức' : 'Kết nối & Sàn'}
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
                >
                  {statusFilter === 'installed' ? 'Đã cài đặt' : 'Chưa cài đặt'}
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 whitespace-nowrap"
                >
                  {activeCategoryLabel}
                  <X className="h-2.5 w-2.5" />
                </button>
              )}

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm ứng dụng, phân hệ, đơn vị vận chuyển..."
                className="min-w-[140px] flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Pagination + Grid/List Toggle + Close */}
          <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0">
            {section === 'apps' && (
              <>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                  {rangeStart}–{rangeEnd} / {filteredApps.length}
                </span>
                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                    aria-label="Trang trước"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="border-l border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                    aria-label="Trang sau"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="Dạng lưới thẻ"
                    aria-label="Dạng lưới thẻ"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`border-l border-slate-200 dark:border-slate-700 p-1.5 cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="Dạng danh sách"
                    aria-label="Dạng danh sách"
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
              aria-label="Đóng Kho Ứng dụng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-xs font-medium shrink-0 ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] underline cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {/* ================= BODY: LEFT SIDEBAR + MAIN CATALOG ================= */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Category Sidebar (Desktop) */}
          <aside className="hidden md:flex w-[228px] shrink-0 flex-col overflow-y-auto border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3 px-2.5 select-none">
            {/* Group 1: ỨNG DỤNG */}
            <div className="mb-4">
              <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                <Folder className="h-3.5 w-3.5" />
                <span>ỨNG DỤNG</span>
              </div>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSection('apps');
                    setKindFilter('all');
                  }}
                  className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    section === 'apps' && kindFilter === 'all'
                      ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">Ứng dụng chính thức</span>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {ERP_APP_STORE_CATALOG.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSection('apps');
                    setKindFilter('connector');
                  }}
                  className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    section === 'apps' && kindFilter === 'connector'
                      ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">Kết nối Sàn & Vận tải</span>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {ERP_APP_STORE_CATALOG.filter((a) => a.kind === 'connector').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('industries')}
                  className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    section === 'industries'
                      ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">Ngành nghề (Gói mẫu)</span>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {INDUSTRY_PRESET_CARDS.length}
                  </span>
                </button>
              </div>
            </div>

            {/* Group 2: TRẠNG THÁI */}
            <div className="mb-4">
              <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>TRẠNG THÁI</span>
              </div>
              <div className="space-y-0.5">
                {[
                  { id: 'all', label: 'Tất cả', count: ERP_APP_STORE_CATALOG.length },
                  { id: 'installed', label: 'Đã cài đặt', count: installedTotalCount },
                  {
                    id: 'available',
                    label: 'Chưa cài đặt',
                    count: ERP_APP_STORE_CATALOG.length - installedTotalCount,
                  },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSection('apps');
                      setStatusFilter(st.id as 'all' | 'installed' | 'available');
                    }}
                    className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      section === 'apps' && statusFilter === st.id
                        ? 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span className="text-[11px] tabular-nums text-slate-400">{st.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Group 3: DANH MỤC */}
            <div>
              <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                <Folder className="h-3.5 w-3.5" />
                <span>DANH MỤC</span>
              </div>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSection('apps');
                    setCategoryFilter('all');
                  }}
                  className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    section === 'apps' && categoryFilter === 'all'
                      ? 'bg-slate-900 text-white font-semibold dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>Tất cả</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      section === 'apps' && categoryFilter === 'all'
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {categoryCounts.all}
                  </span>
                </button>
                {APP_STORE_CATEGORIES.map((cat) => {
                  const active = section === 'apps' && categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSection('apps');
                        setCategoryFilter(cat.id);
                      }}
                      className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white font-semibold dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{cat.label}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {categoryCounts[cat.id] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-5">
            {/* Mobile Category Horizontal Bar */}
            <div className="mb-3 flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSection('apps');
                  setCategoryFilter('all');
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  section === 'apps' && categoryFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                Tất cả ({categoryCounts.all})
              </button>
              <button
                type="button"
                onClick={() => setSection('industries')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  section === 'industries'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                Ngành nghề
              </button>
              {APP_STORE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSection('apps');
                    setCategoryFilter(cat.id);
                  }}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    section === 'apps' && categoryFilter === cat.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cat.label} ({categoryCounts[cat.id] || 0})
                </button>
              ))}
            </div>

            {!canConfigure && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Bạn vẫn có thể mở tất cả ứng dụng đã cài đặt; chỉ vai trò có quyền{' '}
                  <strong>Sửa Cấu hình</strong> mới được cài đặt hoặc gỡ phân hệ.
                </span>
              </div>
            )}

            {/* VIEW A: INDUSTRY PRESETS ("NGÀNH NGHỀ") */}
            {section === 'industries' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gói Cấu hình Theo Ngành nghề Doanh nghiệp
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Bật/tắt nhanh bộ ứng dụng phù hợp mô hình vận hành chỉ với 1 lần chọn. Toàn bộ dữ liệu nghiệp vụ vẫn được bảo toàn.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {INDUSTRY_PRESET_CARDS.map((preset) => {
                    const isActive = (config.preset || 'all') === preset.id;
                    const isApplying = busyPresetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`flex flex-col justify-between rounded-lg border bg-white dark:bg-slate-900 p-4 transition-colors ${
                          isActive
                            ? 'border-emerald-600 dark:border-emerald-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <Building2 className="h-5 w-5" />
                              </div>
                              <div>
                                <div className="text-sm font-bold text-slate-900 dark:text-white">
                                  {preset.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {isActive ? 'Đang áp dụng' : 'Gói ngành nghề'}
                                </div>
                              </div>
                            </div>
                          </div>
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            {preset.subtitle}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {preset.summary}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {preset.disabledModules.length === 0
                              ? 'Bật toàn bộ phân hệ'
                              : `Ẩn ${preset.disabledModules.length} phân hệ chưa dùng`}
                          </span>
                          <button
                            type="button"
                            disabled={!canConfigure || isApplying || isActive}
                            onClick={() => handleApplyIndustryPreset(preset.id)}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                              isActive
                                ? 'border border-emerald-600 text-emerald-700 dark:text-emerald-400'
                                : 'bg-indigo-600 text-white hover:bg-indigo-700'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Đang sử dụng
                              </>
                            ) : isApplying ? (
                              'Đang áp dụng...'
                            ) : (
                              'Áp dụng gói này'
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : filteredApps.length === 0 ? (
              /* EMPTY STATE */
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-14 px-6 text-center space-y-3">
                <Search className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Không tìm thấy ứng dụng phù hợp
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Thử xóa bộ lọc danh mục hoặc tìm kiếm bằng từ khóa khác (VD: Bán hàng, POS, Tồn kho, Shopee, GHN).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                    setKindFilter('all');
                  }}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 cursor-pointer"
                >
                  Hiển thị lại tất cả ứng dụng
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              /* VIEW B: ODOO-STYLE 4-COLUMN CARD GRID */
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pagedApps.map((app) => {
                  const Icon = app.icon;
                  const installed = isAppInstalled(app);
                  const isBusy = busyAppId === app.id;
                  const menuOpen = openMenuAppId === app.id;
                  const catName =
                    APP_STORE_CATEGORIES.find((c) => c.id === app.category)?.label || '';

                  return (
                    <div
                      key={app.id}
                      className="relative flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                    >
                      {/* Top Row: Icon + Title/Subtitle + Action Menu */}
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${ICON_TONE_STYLES[app.tone]}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1 pr-5">
                          <div className="truncate text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                            {app.name}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed min-h-[30px]">
                            {app.subtitle}
                          </p>
                        </div>

                        {/* Top-right ⋮ Menu */}
                        <div className="absolute right-2 top-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmUninstallId(null);
                              setOpenMenuAppId(menuOpen ? null : app.id);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            aria-label={`Tùy chọn cho ${app.name}`}
                          >
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>

                          {menuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-7 z-30 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg text-xs"
                            >
                              {installed && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenApp(app)}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <ArrowUpRight className="h-3.5 w-3.5 text-indigo-600" />
                                  Mở ứng dụng
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuAppId(null);
                                  setDetailApp(app);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Info className="h-3.5 w-3.5 text-slate-500" />
                                Thông tin phân hệ
                              </button>
                              {canConfigure && installed && app.toggleKey !== 'system_setup' && (
                                confirmUninstallId === app.id ? (
                                  <div className="border-t border-slate-100 dark:border-slate-800 mt-1 px-2.5 py-1.5 space-y-1.5">
                                    <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                                      Xác nhận gỡ cài đặt?
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleInstallOrUninstall(app, false)}
                                        className="flex-1 rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                      >
                                        Gỡ ngay
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmUninstallId(null)}
                                        className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                                      >
                                        Hủy
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmUninstallId(app.id)}
                                    className="flex w-full items-center gap-2 border-t border-slate-100 dark:border-slate-800 mt-1 px-3 py-1.5 text-left font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Gỡ cài đặt
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Row: Clean Metadata + Odoo-style Action Buttons */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 pl-0 sm:pl-14">
                        <div className="flex items-center gap-1.5">
                          {installed ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenApp(app)}
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Mở ứng dụng
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy || !canConfigure}
                              onClick={() => handleInstallOrUninstall(app, true)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-800 dark:bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-900 hover:bg-slate-900 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {isBusy ? 'Đang cài đặt...' : 'Cài đặt'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailApp(app)}
                            className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Thông tin
                          </button>
                        </div>

                        <span
                          className={`text-[10px] font-semibold truncate ${
                            installed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          title={catName}
                        >
                          {installed ? 'Đã cài' : catName}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* VIEW C: HIGH-DENSITY ENTERPRISE LIST VIEW */
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 pl-4 pr-3">Ứng dụng</th>
                      <th className="py-2.5 px-3">Danh mục</th>
                      <th className="py-2.5 px-3">Mô tả chức năng</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pagedApps.map((app) => {
                      const Icon = app.icon;
                      const installed = isAppInstalled(app);
                      const isBusy = busyAppId === app.id;
                      const catName =
                        APP_STORE_CATEGORIES.find((c) => c.id === app.category)?.label || '';
                      return (
                        <tr
                          key={app.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2.5 pl-4 pr-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${ICON_TONE_STYLES[app.tone]}`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {app.name}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400">
                                  {app.moduleCode}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {catName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 max-w-md truncate">
                            {app.subtitle}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`text-[11px] font-semibold ${
                                installed
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {installed ? 'Đã cài đặt' : 'Chưa cài đặt'}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {installed ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenApp(app)}
                                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                                >
                                  Mở
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy || !canConfigure}
                                  onClick={() => handleInstallOrUninstall(app, true)}
                                  className="rounded-md bg-slate-800 dark:bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-900 hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                                >
                                  {isBusy ? 'Đang cài...' : 'Cài đặt'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDetailApp(app)}
                                className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                Thông tin
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </main>
        </div>

        {/* ================= MODULE DETAIL MODAL ("THÔNG TIN PHÂN HỆ") ================= */}
        {detailApp && (() => {
          const DetailIcon = detailApp.icon;
          const installed = isAppInstalled(detailApp);
          const isBusy = busyAppId === detailApp.id;
          const catLabel =
            APP_STORE_CATEGORIES.find((c) => c.id === detailApp.category)?.label || '';
          return (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
              onClick={() => {
                setDetailApp(null);
                setConfirmUninstallId(null);
              }}
            >
              <div
                className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${ICON_TONE_STYLES[detailApp.tone]}`}
                    >
                      <DetailIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {detailApp.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{catLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">{detailApp.moduleCode}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            installed
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400'
                          }
                        >
                          {installed ? 'Đã cài đặt' : 'Chưa cài đặt'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailApp(null);
                      setConfirmUninstallId(null);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Đóng chi tiết phân hệ"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {detailApp.description}
                </p>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Tính năng nổi bật trong ROAR ERP
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {detailApp.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3.5">
                  <div>
                    {canConfigure && installed && detailApp.toggleKey !== 'system_setup' && (
                      confirmUninstallId === detailApp.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleInstallOrUninstall(detailApp, false)}
                            className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Xác nhận gỡ cài đặt
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUninstallId(null)}
                            className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmUninstallId(detailApp.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Gỡ cài đặt
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailApp(null);
                        setConfirmUninstallId(null);
                      }}
                      className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Đóng
                    </button>
                    {installed ? (
                      <button
                        type="button"
                        onClick={() => handleOpenApp(detailApp)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        Mở ứng dụng
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy || !canConfigure}
                        onClick={() => handleInstallOrUninstall(detailApp, true)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy ? 'Đang cài đặt...' : 'Cài đặt ngay'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
