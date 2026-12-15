import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Grid2x2,
  History,
  Home,
  LayoutDashboard,
  Link2,
  Search,
  X,
} from 'lucide-react';
import type { ErpSubModuleId } from '../../types/erpTypes';
import {
  ERP_INTERLINK_GRAPH,
  ERP_WORKFLOW_FLOWS,
  type WorkspaceNavTarget,
} from './erpInterlinkConfig';

export interface ErpNavModuleDescriptor {
  id: ErpSubModuleId;
  group: 'governance' | 'core' | 'marketing' | 'industry' | 'collab';
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface ErpNavGroupDescriptor {
  key: 'governance' | 'core' | 'marketing' | 'industry' | 'collab';
  label: string;
  shortLabel: string;
}

const DIRECTION_LABEL: Record<'upstream' | 'downstream' | 'related', string> = {
  upstream: 'Đầu vào',
  downstream: 'Bước kế',
  related: 'Liên kết',
};

const DIRECTION_TONE: Record<'upstream' | 'downstream' | 'related', string> = {
  upstream: 'text-sky-700 dark:text-sky-300',
  downstream: 'text-emerald-700 dark:text-emerald-300',
  related: 'text-indigo-700 dark:text-indigo-300',
};

const WORKSPACE_QUICK_LIST: Array<{
  tab: WorkspaceNavTarget;
  label: string;
  subtitle: string;
}> = [
  { tab: 'dashboard', label: 'Tổng quan NEXO', subtitle: 'KPI điều hành & doanh thu' },
  { tab: 'pos', label: 'Bán hàng tại Quầy (POS)', subtitle: 'Thu ngân & in hóa đơn' },
  { tab: 'orders', label: 'Đơn hàng, Giao thu & HĐĐT', subtitle: 'Quản lý đơn & COD' },
  { tab: 'leads', label: 'Khách hàng & Quét SĐT', subtitle: 'Hồ sơ CRM & phân nhóm' },
  { tab: 'inbox', label: 'Hộp thư Đa kênh', subtitle: 'Zalo, Facebook & chăm sóc' },
  { tab: 'inventory', label: 'Kho vận & Đa chi nhánh', subtitle: 'Tồn kho & mã vạch SKU' },
  { tab: 'operations', label: 'Đội ngũ, OKR & Vận hành', subtitle: 'KPI nhân sự & chấm công' },
  { tab: 'reports', label: 'Báo cáo & Xuất file', subtitle: 'Tổng hợp tài chính & Excel' },
  { tab: 'settings', label: 'Cài đặt & Sao lưu Cloud', subtitle: 'Google Drive & phân quyền' },
];

interface ErpInternalNavStripProps {
  activeModule: ErpNavModuleDescriptor;
  activeGroup: ErpNavGroupDescriptor;
  groups: ErpNavGroupDescriptor[];
  visibleModules: ErpNavModuleDescriptor[];
  pendingCounts: Partial<Record<ErpSubModuleId, number>>;
  recentModules: ErpSubModuleId[];
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onSelectModule: (id: ErpSubModuleId) => void;
  onOpenLauncher: () => void;
  onNavigateWorkspace?: (tab: WorkspaceNavTarget) => void;
  onOpenMobileInterlinks?: () => void;
}

export const ErpInternalNavStrip: React.FC<ErpInternalNavStripProps> = ({
  activeModule,
  activeGroup,
  groups,
  visibleModules,
  pendingCounts,
  recentModules,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  onSelectModule,
  onOpenLauncher,
  onNavigateWorkspace,
  onOpenMobileInterlinks,
}) => {
  const moduleById = useMemo(() => {
    const map = new Map<ErpSubModuleId, ErpNavModuleDescriptor>();
    visibleModules.forEach((m) => map.set(m.id, m));
    return map;
  }, [visibleModules]);

  const interlinkMeta = ERP_INTERLINK_GRAPH[activeModule.id];
  const workflowFlow = interlinkMeta ? ERP_WORKFLOW_FLOWS[interlinkMeta.flowId] : undefined;

  const flowSteps = useMemo(() => {
    if (!workflowFlow) return [];
    return workflowFlow.steps.filter((s) => moduleById.has(s.moduleId));
  }, [workflowFlow, moduleById]);

  const recentItems = useMemo(() => {
    return recentModules
      .filter((id) => id !== activeModule.id && moduleById.has(id))
      .slice(0, 3)
      .map((id) => moduleById.get(id)!);
  }, [recentModules, activeModule.id, moduleById]);

  const firstModuleByGroup = useMemo(() => {
    const map = new Map<string, ErpSubModuleId>();
    for (const m of visibleModules) {
      if (!map.has(m.group)) {
        map.set(m.group, m.id);
      }
    }
    return map;
  }, [visibleModules]);

  return (
    <nav
      aria-label="Điều hướng nội bộ ERP và luồng nghiệp vụ"
      className="rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
    >
      {/* Row 1: History Back/Forward + Breadcrumb + 4-Domain Group Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 shrink-0">
            <button
              type="button"
              onClick={onGoBack}
              disabled={!canGoBack}
              title="Quay lại phân hệ trước"
              aria-label="Quay lại phân hệ trước"
              className="flex h-7 w-7 sm:h-7.5 sm:w-7.5 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <span className="h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            <button
              type="button"
              onClick={onGoForward}
              disabled={!canGoForward}
              title="Tiến tới phân hệ sau"
              aria-label="Tiến tới phân hệ sau"
              className="flex h-7 w-7 sm:h-7.5 sm:w-7.5 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Breadcrumb Trail */}
          <ol className="flex items-center gap-1 text-xs min-w-0 overflow-hidden">
            {onNavigateWorkspace && (
              <li className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateWorkspace('dashboard')}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Home className="h-3 w-3" />
                  <span>NEXO</span>
                </button>
                <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-700" aria-hidden="true" />
              </li>
            )}
            <li className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenLauncher}
                className="font-medium text-slate-500 hover:text-indigo-700 dark:text-slate-400 dark:hover:text-indigo-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                ERP
              </button>
              <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-700" aria-hidden="true" />
            </li>
            <li className="hidden md:flex items-center gap-1 shrink-0">
              <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {activeGroup.shortLabel}
              </span>
              <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-700" aria-hidden="true" />
            </li>
            <li className="font-semibold text-slate-900 dark:text-white truncate">
              {activeModule.shortLabel}
            </li>
          </ol>
        </div>

        {/* Right: 4-Group Fast Rail (Desktop) + Mobile Interlink Trigger */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1 rounded-lg bg-slate-100/90 p-0.5 border border-slate-200/80 dark:border-slate-800 dark:bg-slate-950">
            {groups.map((grp) => {
              const targetId = firstModuleByGroup.get(grp.key);
              if (!targetId) return null;
              const isCurrentGroup = activeGroup.key === grp.key;
              return (
                <button
                  key={grp.key}
                  type="button"
                  onClick={() => {
                    if (!isCurrentGroup) onSelectModule(targetId);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isCurrentGroup
                      ? 'bg-white text-slate-900 shadow-xs font-semibold dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {grp.shortLabel}
                </button>
              );
            })}
          </div>

          {onOpenMobileInterlinks && (
            <button
              type="button"
              onClick={onOpenMobileInterlinks}
              className="md:hidden inline-flex h-7 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2 text-[11px] font-semibold text-indigo-700 whitespace-nowrap shrink-0 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Link2 className="h-3 w-3" />
              <span>Liên kết</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: End-to-End Interactive Workflow Chain + Recently Visited Quick Links */}
      {(flowSteps.length > 0 || recentItems.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 bg-slate-50/65 dark:bg-slate-950/40 text-xs">
          {/* End-to-End Business Process Interlink Stepper */}
          {flowSteps.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pr-1">
                <Compass className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden sm:inline">Luồng liên kết:</span>
              </span>
              {flowSteps.map((step, idx) => {
                const isActive = step.moduleId === activeModule.id;
                const count = pendingCounts[step.moduleId] || 0;
                return (
                  <React.Fragment key={step.moduleId}>
                    {idx > 0 && (
                      <ChevronRight
                        className="h-3 w-3 shrink-0 text-slate-300 dark:text-slate-700"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectModule(step.moduleId)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white font-semibold dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <span>{step.label}</span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[10px] font-semibold tabular-nums ${
                            isActive
                              ? 'text-amber-300 dark:text-amber-700'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Recent Visited ERP Modules */}
          {recentItems.length > 0 && (
            <div className="hidden xl:flex items-center gap-2 shrink-0 pl-3 border-l border-slate-200 dark:border-slate-800">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                <History className="h-3 w-3" />
                <span>Vừa mở:</span>
              </span>
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectModule(item.id)}
                  className="text-[11px] font-medium text-slate-600 hover:text-indigo-700 hover:underline underline-offset-4 dark:text-slate-300 dark:hover:text-indigo-300 whitespace-nowrap cursor-pointer"
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

interface ErpInterlinkFooterPanelProps {
  activeModule: ErpNavModuleDescriptor;
  visibleModules: ErpNavModuleDescriptor[];
  pendingCounts: Partial<Record<ErpSubModuleId, number>>;
  onSelectModule: (id: ErpSubModuleId) => void;
  onNavigateWorkspace?: (tab: WorkspaceNavTarget) => void;
}

export const ErpInterlinkFooterPanel: React.FC<ErpInterlinkFooterPanelProps> = ({
  activeModule,
  visibleModules,
  pendingCounts,
  onSelectModule,
  onNavigateWorkspace,
}) => {
  const moduleById = useMemo(() => {
    const map = new Map<ErpSubModuleId, ErpNavModuleDescriptor>();
    visibleModules.forEach((m) => map.set(m.id, m));
    return map;
  }, [visibleModules]);

  const meta = ERP_INTERLINK_GRAPH[activeModule.id];
  const flow = meta ? ERP_WORKFLOW_FLOWS[meta.flowId] : undefined;

  const erpLinks = useMemo(() => {
    if (!meta) return [];
    return meta.erpLinks
      .map((link) => {
        const mod = moduleById.get(link.moduleId);
        if (!mod) return null;
        return { ...link, module: mod };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [meta, moduleById]);

  const workspaceLinks = meta?.workspaceLinks || [];

  if (erpLinks.length === 0 && workspaceLinks.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Liên kết phân hệ ERP liên quan"
      className="rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <Link2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
            Liên kết nghiệp vụ từ {activeModule.shortLabel}
          </h3>
        </div>
        {flow && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {flow.title}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800/80">
        {/* Left: ERP <-> ERP Interlinks */}
        <div className="lg:col-span-8 p-3 sm:p-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
            Chuyển nhanh sang phân hệ ERP liên quan
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {erpLinks.map((link) => {
              const Icon = link.module.icon;
              const pending = pendingCounts[link.moduleId] || 0;
              return (
                <button
                  key={link.moduleId}
                  type="button"
                  onClick={() => onSelectModule(link.moduleId)}
                  className="group flex items-center justify-between gap-3 min-h-[52px] rounded-xl border border-slate-200/80 bg-slate-50/50 px-3 py-2.5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-700/80 dark:hover:bg-indigo-950/30 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200/80 text-indigo-600 group-hover:border-indigo-200 dark:bg-slate-900 dark:border-slate-800 dark:text-indigo-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white truncate">
                        <span className="truncate">{link.module.shortLabel}</span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className={`text-[11px] font-medium shrink-0 ${DIRECTION_TONE[link.direction]}`}>
                          {DIRECTION_LABEL[link.direction]}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {link.relation}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pending > 0 && (
                      <span className="font-mono-num text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        {pending}
                      </span>
                    )}
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-transform dark:group-hover:text-indigo-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: ERP <-> NEXO Workspace Interlinks */}
        <div className="lg:col-span-4 p-3 sm:p-4 bg-slate-50/40 dark:bg-slate-950/30">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
            Liên kết đồng bộ ngoài ERP
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
            {workspaceLinks.map((ws) => (
              <button
                key={ws.tab}
                type="button"
                disabled={!onNavigateWorkspace}
                onClick={() => onNavigateWorkspace?.(ws.tab)}
                className="group w-full min-h-[44px] flex items-center justify-between gap-2 py-2 text-left transition-colors hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer disabled:opacity-50"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300 truncate">
                    {ws.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {ws.relation}
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

interface ErpMobileInterlinkSheetProps {
  open: boolean;
  onClose: () => void;
  activeModule: ErpNavModuleDescriptor;
  groups: ErpNavGroupDescriptor[];
  visibleModules: ErpNavModuleDescriptor[];
  pendingCounts: Partial<Record<ErpSubModuleId, number>>;
  recentModules: ErpSubModuleId[];
  onSelectModule: (id: ErpSubModuleId) => void;
  onNavigateWorkspace?: (tab: WorkspaceNavTarget) => void;
}

export const ErpMobileInterlinkSheet: React.FC<ErpMobileInterlinkSheetProps> = ({
  open,
  onClose,
  activeModule,
  groups,
  visibleModules,
  pendingCounts,
  recentModules,
  onSelectModule,
  onNavigateWorkspace,
}) => {
  const [sheetTab, setSheetTab] = useState<'interlinks' | 'modules' | 'workspace'>('interlinks');
  const [query, setQuery] = useState('');

  const moduleById = useMemo(() => {
    const map = new Map<ErpSubModuleId, ErpNavModuleDescriptor>();
    visibleModules.forEach((m) => map.set(m.id, m));
    return map;
  }, [visibleModules]);

  const meta = ERP_INTERLINK_GRAPH[activeModule.id];
  const flow = meta ? ERP_WORKFLOW_FLOWS[meta.flowId] : undefined;

  const contextualLinks = useMemo(() => {
    if (!meta) return [];
    return meta.erpLinks
      .map((l) => {
        const mod = moduleById.get(l.moduleId);
        return mod ? { ...l, module: mod } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [meta, moduleById]);

  const recentItems = useMemo(() => {
    return recentModules
      .filter((id) => id !== activeModule.id && moduleById.has(id))
      .slice(0, 4)
      .map((id) => moduleById.get(id)!);
  }, [recentModules, activeModule.id, moduleById]);

  const groupedModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .map((grp) => ({
        ...grp,
        items: visibleModules.filter((m) => {
          if (m.group !== grp.key) return false;
          if (!q) return true;
          return (
            m.label.toLowerCase().includes(q) ||
            m.shortLabel.toLowerCase().includes(q) ||
            m.subtitle.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, visibleModules, query]);

  if (!open) return null;

  return (
    <div
      className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Điều hướng và liên kết ERP"
        className="w-full max-h-[84dvh] flex flex-col rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Điều hướng & Liên kết ERP
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Đang mở: {activeModule.shortLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng điều hướng ERP"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Sheet Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSheetTab('interlinks')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                sheetTab === 'interlinks'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Liên kết</span>
            </button>
            <button
              type="button"
              onClick={() => setSheetTab('modules')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                sheetTab === 'modules'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span>Phân hệ ({visibleModules.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSheetTab('workspace')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                sheetTab === 'workspace'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>NEXO</span>
            </button>
          </div>
        </div>

        {/* Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {sheetTab === 'interlinks' && (
            <>
              {flow && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {flow.title}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {flow.steps
                      .filter((s) => moduleById.has(s.moduleId))
                      .map((step, idx) => {
                        const active = step.moduleId === activeModule.id;
                        return (
                          <React.Fragment key={step.moduleId}>
                            {idx > 0 && (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-700" />
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onSelectModule(step.moduleId);
                                onClose();
                              }}
                              className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                              }`}
                            >
                              {step.label}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Liên kết trực tiếp từ {activeModule.shortLabel}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                  {contextualLinks.map((link) => {
                    const Icon = link.module.icon;
                    const pending = pendingCounts[link.moduleId] || 0;
                    return (
                      <button
                        key={link.moduleId}
                        type="button"
                        onClick={() => {
                          onSelectModule(link.moduleId);
                          onClose();
                        }}
                        className="w-full min-h-[56px] flex items-center justify-between gap-3 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white truncate">
                              <span className="truncate">{link.module.shortLabel}</span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                ·
                              </span>
                              <span className={`text-[11px] font-medium ${DIRECTION_TONE[link.direction]}`}>
                                {DIRECTION_LABEL[link.direction]}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {link.relation}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {pending > 0 && (
                            <span className="font-mono-num text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
                              {pending}
                            </span>
                          )}
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {recentItems.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Phân hệ vừa mở gần đây
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {recentItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectModule(item.id);
                            onClose();
                          }}
                          className="min-h-[46px] flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span className="truncate">{item.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {meta && meta.workspaceLinks.length > 0 && onNavigateWorkspace && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Liên kết ngoài ERP
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {meta.workspaceLinks.map((ws) => (
                      <button
                        key={ws.tab}
                        type="button"
                        onClick={() => {
                          onNavigateWorkspace(ws.tab);
                          onClose();
                        }}
                        className="min-h-[48px] flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-left dark:border-slate-800 dark:bg-slate-950 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {ws.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {ws.relation}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {sheetTab === 'modules' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm nhanh phân hệ ERP..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Xóa từ khóa"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {groupedModules.map((group) => (
                <div key={group.key} className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    {group.label}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = item.id === activeModule.id;
                      const count = pendingCounts[item.id] || 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectModule(item.id);
                            onClose();
                          }}
                          className={`w-full min-h-[52px] flex items-center justify-between gap-3 px-3.5 py-2.5 text-left cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                              : 'bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{item.label}</div>
                              <div
                                className={`text-[11px] truncate ${
                                  active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          {count > 0 && (
                            <span
                              className={`font-mono-num text-xs font-bold tabular-nums shrink-0 ${
                                active ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {sheetTab === 'workspace' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              {WORKSPACE_QUICK_LIST.map((ws) => (
                <button
                  key={ws.tab}
                  type="button"
                  onClick={() => {
                    onNavigateWorkspace?.(ws.tab);
                    onClose();
                  }}
                  className="w-full min-h-[54px] flex items-center justify-between gap-3 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {ws.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {ws.subtitle}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
