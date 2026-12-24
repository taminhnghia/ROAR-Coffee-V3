import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Banknote,
  BarChart3,
  Bell,
  Blocks,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Car,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Command,
  Compass,
  Crown,
  Factory,
  FileSignature,
  FileSpreadsheet,
  Film,
  Flame,
  Gift,
  Grid2x2,
  HardDrive,
  History,
  Home,
  Link2,
  MapPin,
  Maximize2,
  Megaphone,
  MessageSquare,
  Minimize2,
  Pin,
  PinOff,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stamp,
  Tv,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ErpModulesConfig,
  ErpSubModuleId,
  ErpSuiteState,
} from '../types/erpTypes';
import { memberAuthFetch } from '../utils/memberAuth';
import { safeReadApiJson } from '../utils/safeApiJson';
import { subscribeErpRealtime } from '../utils/erpRealtimeClient';
import { fetchErpCloudSnapshot, saveErpCloudSnapshot } from '../services/erpCloudSync';
import { COMPANY_DEMO_ACCOUNTS } from '../data/erpCompanyOrgMatrix';
import {
  getActiveDemoRoleId,
  isModuleAllowedForRbac,
  resolveEffectiveErpRbac,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
} from '../utils/erpRbacContext';
import { MobileModulePicker, type MobilePickerGroup } from './ui/CompactTabBar';
import {
  isDynamicImportError,
  lazyNamedWithRetry,
  triggerGuardedChunkReload,
} from '../../lib/lazyWithRetry';

class ErpModuleErrorBoundary extends React.Component<
  {
    resetKey: string;
    moduleLabel: string;
    onBackHome: () => void;
    children: React.ReactNode;
  },
  { error: Error | null }
> {
  constructor(props: {
    resetKey: string;
    moduleLabel: string;
    onBackHome: () => void;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error) {
    if (isDynamicImportError(error)) {
      triggerGuardedChunkReload();
    }
  }

  render() {
    if (this.state.error) {
      const isChunkErr = isDynamicImportError(this.state.error);
      return (
        <div className="rounded-lg border border-amber-200 bg-white p-6 text-xs dark:border-amber-900/70 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">
                {isChunkErr
                  ? `Không tải được phân hệ ${this.props.moduleLabel} do kết nối hoặc bản dựng mới`
                  : `Phân hệ ${this.props.moduleLabel} gặp sự cố hiển thị`}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {isChunkErr
                  ? 'Hệ thống vừa cập nhật phiên bản mới hoặc mạng tạm gián đoạn. Nhấn tải lại để tiếp tục ngay.'
                  : this.state.error.message}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isChunkErr) {
                    window.location.reload();
                  } else {
                    this.setState({ error: null });
                  }
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#00552B] px-3 font-semibold text-white hover:bg-[#003D25] cursor-pointer"
              >
                Tải lại phân hệ
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ error: null });
                  this.props.onBackHome();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 px-3 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Về Bàn làm việc
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ErpCoreModulesPanel = lazyNamedWithRetry(() => import('./erp/ErpCoreModulesPanel'), 'ErpCoreModulesPanel');
const ErpIndustryModulesPanel = lazyNamedWithRetry(() => import('./erp/ErpIndustryModulesPanel'), 'ErpIndustryModulesPanel');
const ErpCollabModulesPanel = lazyNamedWithRetry(() => import('./erp/ErpCollabModulesPanel'), 'ErpCollabModulesPanel');
const ErpGovernanceModulesPanel = lazyNamedWithRetry(() => import('./erp/ErpGovernanceModulesPanel'), 'ErpGovernanceModulesPanel');
const ErpOpsExtendedPanel = lazyNamedWithRetry(() => import('./erp/ErpOpsExtendedPanel'), 'ErpOpsExtendedPanel');
const ErpDigitalModulesPanel = lazyNamedWithRetry(() => import('./erp/ErpDigitalModulesPanel'), 'ErpDigitalModulesPanel');
const ErpSalesFmcgPanel = lazyNamedWithRetry(() => import('./erp/ErpSalesFmcgPanel'), 'ErpSalesFmcgPanel');
const ErpWarehouseWmsPanel = lazyNamedWithRetry(() => import('./erp/ErpWarehouseWmsPanel'), 'ErpWarehouseWmsPanel');
const ErpCashTreasuryPanel = lazyNamedWithRetry(() => import('./erp/ErpCashTreasuryPanel'), 'ErpCashTreasuryPanel');
const ErpChainOpsPanel = lazyNamedWithRetry(() => import('./erp/ErpChainOpsPanel'), 'ErpChainOpsPanel');
const ErpRetailLoyaltyPanel = lazyNamedWithRetry(() => import('./erp/ErpRetailLoyaltyPanel'), 'ErpRetailLoyaltyPanel');
const ErpChainFinancePanel = lazyNamedWithRetry(() => import('./erp/ErpChainFinancePanel'), 'ErpChainFinancePanel');
const ErpStoreOpsPanel = lazyNamedWithRetry(() => import('./erp/ErpStoreOpsPanel'), 'ErpStoreOpsPanel');
const ErpOmnichannelTaxPanel = lazyNamedWithRetry(() => import('./erp/ErpOmnichannelTaxPanel'), 'ErpOmnichannelTaxPanel');
const ErpDmsFranchisePanel = lazyNamedWithRetry(() => import('./erp/ErpDmsFranchisePanel'), 'ErpDmsFranchisePanel');
const ErpPowerGovernancePanel = lazyNamedWithRetry(() => import('./erp/ErpPowerGovernancePanel'), 'ErpPowerGovernancePanel');
const ErpEnterpriseSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpEnterpriseSuitePanel'), 'ErpEnterpriseSuitePanel');
const ErpNexoTier1SuitePanel = lazyNamedWithRetry(() => import('./erp/ErpNexoTier1SuitePanel'), 'ErpNexoTier1SuitePanel');
const ErpNexoFrontierSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpNexoFrontierSuitePanel'), 'ErpNexoFrontierSuitePanel');
const ErpNexoApexSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpNexoApexSuitePanel'), 'ErpNexoApexSuitePanel');
const ErpNexoHorizonSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpNexoHorizonSuitePanel'), 'ErpNexoHorizonSuitePanel');
const ErpMarketingSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpMarketingSuitePanel'), 'ErpMarketingSuitePanel');
const ErpQrGpsAttendancePanel = lazyNamedWithRetry(() => import('./erp/ErpQrGpsAttendancePanel'), 'ErpQrGpsAttendancePanel');
const ErpExecutiveProSuitePanel = lazyNamedWithRetry(() => import('./erp/ErpExecutiveProSuitePanel'), 'ErpExecutiveProSuitePanel');
const ErpUnifiedReportsHubPanel = lazyNamedWithRetry(() => import('./erp/ErpUnifiedReportsHubPanel'), 'ErpUnifiedReportsHubPanel');
const ErpRoasteryAndTreasuryProPanel = lazyNamedWithRetry(() => import('./erp/ErpRoasteryAndTreasuryProPanel'), 'ErpRoasteryAndTreasuryProPanel');
const ErpHrmManagementPanel = lazyNamedWithRetry(() => import('./erp/ErpHrmManagementPanel'), 'ErpHrmManagementPanel');
import type { ExecutiveProTabId } from './erp/ErpExecutiveProSuitePanel';
import { ERP_QUICK_CREATE_LABEL } from './erp/erpQuickCreateLabels';
import type { ErpDetailTarget } from './erp/ErpRecordDetailDrawer';
import type { MasterSetupTabId } from './erp/ErpMasterSetupPanel';
const ErpCommandPaletteModal = lazyNamedWithRetry(() => import('./erp/ErpCommandPaletteModal'), 'ErpCommandPaletteModal');
const ErpTvWarRoomOverlay = lazyNamedWithRetry(() => import('./erp/ErpTvWarRoomOverlay'), 'ErpTvWarRoomOverlay');
const ErpQuickCreateModal = lazyNamedWithRetry(() => import('./erp/ErpQuickCreateModal'), 'ErpQuickCreateModal');
const ErpRecordDetailDrawer = lazyNamedWithRetry(() => import('./erp/ErpRecordDetailDrawer'), 'ErpRecordDetailDrawer');
import { resolveTargetByCode } from './erp/erpOrderLinkResolver';
import {
  ERP_DIRECT_NAVIGATE_MODULE_EVENT,
  ERP_DIRECT_OPEN_RECORD_EVENT,
  canRbacOpenDetailTarget,
  openErpRecordDirect,
  type ErpDirectRecordRequest,
} from '../utils/erpDirectLink';
const ErpEmployeeProfileModal = lazyNamedWithRetry(() => import('./erp/ErpEmployeeProfileModal'), 'ErpEmployeeProfileModal');
import { ErpRoleHomeDashboard } from './erp/ErpRoleHomeDashboard';
import { ERP_OPEN_ROLE_HOME_EVENT } from '../data/erpRoleDashboardConfig';
import { ErpModuleDashboard } from './erp/ErpModuleDashboard';
const ErpDriveBackupModal = lazyNamedWithRetry(() => import('./erp/ErpDriveBackupModal'), 'ErpDriveBackupModal');
const ErpCustomerFlowHubModal = lazyNamedWithRetry(() => import('./erp/ErpCustomerFlowHubModal'), 'ErpCustomerFlowHubModal');
const ErpMasterSetupPanel = lazyNamedWithRetry(() => import('./erp/ErpMasterSetupPanel'), 'ErpMasterSetupPanel');
const ErpPaymentOperatingCenterPanel = lazyNamedWithRetry(() => import('./erp/ErpPaymentOperatingCenterPanel'), 'ErpPaymentOperatingCenterPanel');
const ErpMailCenterPanel = lazyNamedWithRetry(() => import('./erp/ErpMailCenterPanel'), 'ErpMailCenterPanel');
const ErpProductionConfigCenterPanel = lazyNamedWithRetry(() => import('./erp/ErpProductionConfigCenterPanel'), 'ErpProductionConfigCenterPanel');
import { ErpModuleSettingsAndReportBar } from './erp/ErpModuleSettingsAndReportBar';
import {
  ErpInterlinkFooterPanel,
  ErpInternalNavStrip,
  ErpMobileInterlinkSheet,
} from './erp/ErpNavigationAndInterlinkBar';
import {
  ERP_INTERLINK_GRAPH,
  ERP_WORKFLOW_FLOWS,
  pushRecentErpModule,
  readRecentErpModules,
  type WorkspaceNavTarget,
} from './erp/erpInterlinkConfig';

type ErpGroupKey = 'governance' | 'core' | 'marketing' | 'industry' | 'collab';

interface ErpModuleTabDef {
  id: ErpSubModuleId;
  group: ErpGroupKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ERP_GROUPS: Array<{ key: ErpGroupKey; label: string; shortLabel: string }> = [
  { key: 'governance', label: 'Quản trị & Phê duyệt', shortLabel: 'Quản trị' },
  { key: 'core', label: 'Bán hàng, Kho WMS & Tài chính', shortLabel: 'Lõi FMCG' },
  { key: 'marketing', label: 'Marketing & Thương hiệu', shortLabel: 'Marketing' },
  { key: 'industry', label: 'Vận hành & Ngành', shortLabel: 'Vận hành' },
  { key: 'collab', label: 'Cộng tác & Chuyển đổi số', shortLabel: 'Cộng tác' },
];

type ToolbarAccentKey = 'indigo' | 'blue' | 'emerald' | 'amber' | 'teal' | 'violet' | 'orange' | 'rose' | 'sky';

const TOOLBAR_ACCENT_STYLES: Record<
  ToolbarAccentKey,
  {
    topStripe: string;
    switcherBtn: string;
    iconText: string;
    siblingActive: string;
    siblingHover: string;
    groupText: string;
    dropdownActive: string;
  }
> = {
  indigo: {
    topStripe: 'border-t-2 border-t-indigo-500 dark:border-t-indigo-400',
    switcherBtn:
      'border-indigo-200/90 bg-indigo-50/90 text-indigo-900 hover:bg-indigo-100/80 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-950',
    iconText: 'text-indigo-600 dark:text-indigo-400',
    siblingActive:
      'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300',
    groupText: 'text-indigo-700 dark:text-indigo-300',
    dropdownActive: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
  },
  blue: {
    topStripe: 'border-t-2 border-t-blue-500 dark:border-t-blue-400',
    switcherBtn:
      'border-blue-200/90 bg-blue-50/90 text-blue-900 hover:bg-blue-100/80 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950',
    iconText: 'text-blue-600 dark:text-blue-400',
    siblingActive:
      'bg-blue-600 text-white shadow-xs dark:bg-blue-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-blue-50/80 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300',
    groupText: 'text-blue-700 dark:text-blue-300',
    dropdownActive: 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white',
  },
  emerald: {
    topStripe: 'border-t-2 border-t-emerald-500 dark:border-t-emerald-400',
    switcherBtn:
      'border-emerald-200/90 bg-emerald-50/90 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-100 dark:hover:bg-emerald-950',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    siblingActive:
      'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300',
    groupText: 'text-emerald-700 dark:text-emerald-300',
    dropdownActive: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white',
  },
  amber: {
    topStripe: 'border-t-2 border-t-amber-500 dark:border-t-amber-400',
    switcherBtn:
      'border-amber-200/90 bg-amber-50/90 text-amber-900 hover:bg-amber-100/80 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-950',
    iconText: 'text-amber-600 dark:text-amber-400',
    siblingActive:
      'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950',
    siblingHover:
      'text-slate-600 hover:bg-amber-50/80 hover:text-amber-800 dark:text-slate-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300',
    groupText: 'text-amber-700 dark:text-amber-300',
    dropdownActive: 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950',
  },
  teal: {
    topStripe: 'border-t-2 border-t-teal-500 dark:border-t-teal-400',
    switcherBtn:
      'border-teal-200/90 bg-teal-50/90 text-teal-900 hover:bg-teal-100/80 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-950',
    iconText: 'text-teal-600 dark:text-teal-400',
    siblingActive:
      'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-teal-50/80 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-teal-950/40 dark:hover:text-teal-300',
    groupText: 'text-teal-700 dark:text-teal-300',
    dropdownActive: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
  },
  violet: {
    topStripe: 'border-t-2 border-t-violet-500 dark:border-t-violet-400',
    switcherBtn:
      'border-violet-200/90 bg-violet-50/90 text-violet-900 hover:bg-violet-100/80 dark:border-violet-800/80 dark:bg-violet-950/60 dark:text-violet-100 dark:hover:bg-violet-950',
    iconText: 'text-violet-600 dark:text-violet-400',
    siblingActive:
      'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-violet-50/80 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300',
    groupText: 'text-violet-700 dark:text-violet-300',
    dropdownActive: 'bg-violet-600 text-white dark:bg-violet-500 dark:text-white',
  },
  orange: {
    topStripe: 'border-t-2 border-t-orange-500 dark:border-t-orange-400',
    switcherBtn:
      'border-orange-200/90 bg-orange-50/90 text-orange-900 hover:bg-orange-100/80 dark:border-orange-800/80 dark:bg-orange-950/60 dark:text-orange-100 dark:hover:bg-orange-950',
    iconText: 'text-orange-600 dark:text-orange-400',
    siblingActive:
      'bg-orange-600 text-white shadow-xs dark:bg-orange-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-orange-50/80 hover:text-orange-700 dark:text-slate-300 dark:hover:bg-orange-950/40 dark:hover:text-orange-300',
    groupText: 'text-orange-700 dark:text-orange-300',
    dropdownActive: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white',
  },
  rose: {
    topStripe: 'border-t-2 border-t-rose-500 dark:border-t-rose-400',
    switcherBtn:
      'border-rose-200/90 bg-rose-50/90 text-rose-900 hover:bg-rose-100/80 dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-100 dark:hover:bg-rose-950',
    iconText: 'text-rose-600 dark:text-rose-400',
    siblingActive:
      'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-rose-50/80 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300',
    groupText: 'text-rose-700 dark:text-rose-300',
    dropdownActive: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
  },
  sky: {
    topStripe: 'border-t-2 border-t-sky-500 dark:border-t-sky-400',
    switcherBtn:
      'border-sky-200/90 bg-sky-50/90 text-sky-900 hover:bg-sky-100/80 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-950',
    iconText: 'text-sky-600 dark:text-sky-400',
    siblingActive:
      'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-sky-50/80 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/40 dark:hover:text-sky-300',
    groupText: 'text-sky-700 dark:text-sky-300',
    dropdownActive: 'bg-sky-600 text-white dark:bg-sky-500 dark:text-white',
  },
};

const ERP_GROUP_ACCENT: Record<ErpGroupKey, ToolbarAccentKey> = {
  governance: 'indigo',
  core: 'blue',
  marketing: 'rose',
  industry: 'orange',
  collab: 'sky',
};

const ERP_MODULE_ACCENT: Record<ErpSubModuleId, ToolbarAccentKey> = {
  system_setup: 'emerald',
  enterprise_suite: 'indigo',
  nexo_tier1_suite: 'violet',
  nexo_frontier_suite: 'emerald',
  nexo_apex_suite: 'sky',
  nexo_horizon_suite: 'amber',
  approvals: 'amber',
  esign: 'sky',
  planning_referrals: 'teal',
  studio: 'violet',
  power_governance: 'indigo',
  sales_fmcg: 'blue',
  warehouse_wms: 'amber',
  cash_treasury: 'emerald',
  chain_ops: 'orange',
  retail_loyalty: 'rose',
  chain_finance: 'indigo',
  store_ops: 'teal',
  omnichannel_tax: 'sky',
  dms_franchise: 'blue',
  accounting_gl: 'emerald',
  procurement_rfq: 'violet',
  mrp_qc: 'orange',
  hrm_suite: 'rose',
  maintenance: 'amber',
  pos_restaurant: 'orange',
  rental: 'teal',
  fleet: 'sky',
  timesheet_budget: 'indigo',
  discuss: 'emerald',
  docs_sheets_esg: 'blue',
  knowledge_lms: 'violet',
  events_surveys: 'rose',
  marketing_campaigns: 'violet',
  marketing_trade_promo: 'amber',
  marketing_content_social: 'rose',
  marketing_crm_leads: 'indigo',
  executive_pro: 'indigo',
  reports_hub: 'emerald',
  roastery_pro_ops: 'amber',
};

type CompactRoleWorkspaceId = 'all' | 'ceo' | 'accounting' | 'roastery_wms' | 'sales_b2b' | 'hrm';

const COMPACT_ROLE_WORKSPACES: Array<{
  id: CompactRoleWorkspaceId;
  label: string;
  modules: ErpSubModuleId[] | 'all';
}> = [
  { id: 'all', label: 'Tất cả', modules: 'all' },
  {
    id: 'ceo',
    label: 'CEO',
    modules: ['reports_hub', 'hrm_suite', 'roastery_pro_ops', 'executive_pro', 'approvals', 'cash_treasury'],
  },
  {
    id: 'hrm',
    label: 'Nhân sự HRM',
    modules: ['hrm_suite', 'timesheet_budget', 'approvals', 'esign', 'knowledge_lms', 'reports_hub'],
  },
  {
    id: 'accounting',
    label: 'Kế toán',
    modules: ['roastery_pro_ops', 'accounting_gl', 'cash_treasury', 'omnichannel_tax', 'chain_finance', 'reports_hub'],
  },
  {
    id: 'roastery_wms',
    label: 'Xưởng & Kho',
    modules: ['roastery_pro_ops', 'mrp_qc', 'warehouse_wms', 'procurement_rfq', 'store_ops', 'maintenance'],
  },
  {
    id: 'sales_b2b',
    label: 'Bán hàng B2B',
    modules: ['roastery_pro_ops', 'sales_fmcg', 'dms_franchise', 'retail_loyalty', 'marketing_crm_leads', 'reports_hub'],
  },
];

const ERP_PINNED_STORAGE_KEY = 'roar_erp_pinned_modules_v1';
const DEFAULT_PINNED_MODULES: ErpSubModuleId[] = [
  'reports_hub',
  'hrm_suite',
  'roastery_pro_ops',
  'sales_fmcg',
  'warehouse_wms',
  'accounting_gl',
];

const ERP_MODULES: ErpModuleTabDef[] = [
  {
    id: 'roastery_pro_ops',
    group: 'core',
    label: 'Xưởng Rang, Kho QR & Tài Chính Pro (Web Sync, Giá vốn rang, VietQR, Sao kê)',
    shortLabel: 'Xưởng Rang Pro',
    subtitle: 'Đồng bộ đơn Web↔ERP trừ tồn BOM FEFO, Tính giá thành & hao hụt mẻ rang, Kiểm kê mã vạch/QR, Mô phỏng dòng tiền 90N + VietQR & Sao kê Excel',
    icon: Flame,
  },
  {
    id: 'reports_hub',
    group: 'governance',
    label: 'Trung tâm Báo cáo Tổng hợp 360° (Bán hàng, Kho, Mua hàng, Tuyến, HĐ, Thu Chi)',
    shortLabel: 'Báo cáo 360°',
    subtitle: 'Báo cáo toàn diện 9 trụ cột: Bán hàng đa chiều (Chi nhánh/NV/Tuyến/Địa bàn), XNT Kho FEFO, Mua hàng, DMS, Hợp đồng, Thu Chi & Sản xuất',
    icon: BarChart3,
  },
  {
    id: 'executive_pro',
    group: 'governance',
    label: 'Trí tuệ Điều hành & AI Pro (Scan HĐ, Dự báo, Lương, OKR, POS)',
    shortLabel: 'AI & Pro Suite',
    subtitle: 'AI Vision Quét Hóa Đơn NĐ123, Dự báo Đứt hàng, Tuổi nợ AR/AP, Bảng lương BHXH/TNCN, Cây OKR & Màn hình Phụ POS',
    icon: Sparkles,
  },
  {
    id: 'system_setup',
    group: 'governance',
    label: 'Khởi tạo & Cấu hình Gốc (Master Setup)',
    shortLabel: 'Setup Hệ thống',
    subtitle: 'Biến gốc, Logo báo cáo, Kho 4 cấp (Trung tâm→Điều phối→Phân phối→Dropshipping), SKU, Nhân sự, Két 111, Ngân hàng 112 & Kết nối phân hệ',
    icon: Settings2,
  },
  {
    id: 'enterprise_suite',
    group: 'governance',
    label: 'Kiểm soát 360°, Dự báo & Enterprise',
    shortLabel: 'Kiểm soát 360°',
    subtitle: 'Kiểm soát chéo 8 đầu mối, Dự báo What-If 90 ngày, 4 Lưu đồ sống, Hợp nhất P&L, Rebate & RBAC',
    icon: Crown,
  },
  {
    id: 'nexo_tier1_suite',
    group: 'governance',
    label: 'NEXO Tier-1 ERP (3-Way, Ngân sách, No-Code, Xưởng, TMĐT & API)',
    shortLabel: 'Tier-1 ERP Pro',
    subtitle: '6 phân hệ chuẩn Enterprise: 3-Way Match/RFQ/OTIF, Ngân sách/TSCĐ/FX, No-Code Studio, Xưởng OEE, Đối soát TMĐT/API & Hợp đồng Định kỳ/Dự án',
    icon: ShieldCheck,
  },
  {
    id: 'nexo_frontier_suite',
    group: 'governance',
    label: 'NEXO Frontier 2026+ (AI Copilot, Process Mining, What-If, Heat-map, ESG & Fraud Shield)',
    shortLabel: 'Frontier AI 2026+',
    subtitle: '7 hệ thống tối tân: AI Action Copilot & OCR, Process Mining O2C/P2P, Hợp nhất Đa pháp nhân & What-If 13 tuần, Dự báo & Bản đồ nhiệt Kho, QR Passport ESG, Ngân hàng & Fraud Shield',
    icon: Sparkles,
  },
  {
    id: 'nexo_apex_suite',
    group: 'governance',
    label: 'NEXO Apex 2027+ (Voice Multi-Agent, AI Pricing, Vision/IoT, EDI/ASN & Zero-Trust Sandbox)',
    shortLabel: 'Apex AI 2027+',
    subtitle: '5 đột phá thế hệ mới: Phòng Điều hành Giọng nói & Multi-Agent, Định giá Động FEFO, AI Chấm kệ DMS & IoT Dự báo hỏng máy, Cổng EDI/ASN & Thương thảo HĐ, Zero-Trust ABAC & Sandbox 1 chạm',
    icon: Sparkles,
  },
  {
    id: 'nexo_horizon_suite',
    group: 'governance',
    label: 'NEXO Horizon 2028+ (Nhượng quyền Tự động, AI VRP Đội xe, Đấu giá Ngược & Cổng Cổ đông)',
    shortLabel: 'Horizon 2028+',
    subtitle: '4 hệ thống mở rộng chuỗi & vốn: Chia Doanh thu Nhượng quyền & VietQR tự động, AI Định tuyến VRP & Ghép chuyến đội xe, Sàn Đấu giá Ngược NCC & Cổng Cổ đông / Kiểm toán thời gian thực',
    icon: Crown,
  },
  {
    id: 'approvals',
    group: 'governance',
    label: 'Phê duyệt Đa cấp & Điều chỉnh',
    shortLabel: 'Phê duyệt',
    subtitle: 'Trình dựng luồng duyệt 1–3 cấp theo hạn mức, vòng lặp Yêu cầu Điều chỉnh tại chỗ & lịch sử ký',
    icon: Stamp,
  },
  {
    id: 'power_governance',
    group: 'governance',
    label: 'Nhập Excel, POS Offline & Khóa sổ Kỳ',
    shortLabel: 'Khóa sổ & Excel',
    subtitle: 'Nhập Excel hàng loạt có kiểm tra lỗi, Hàng đợi POS Ngoại tuyến, Phân quyền Chi nhánh & Khóa kỳ kế toán',
    icon: ShieldCheck,
  },
  {
    id: 'esign',
    group: 'governance',
    label: 'Ký tên điện tử',
    shortLabel: 'Ký điện tử',
    subtitle: 'Ký tay trên màn hình cảm ứng/chuột & cấp mã kiểm chứng toàn vẹn SHA-256',
    icon: FileSignature,
  },
  {
    id: 'planning_referrals',
    group: 'governance',
    label: 'Ca làm & Giới thiệu',
    shortLabel: 'Ca làm',
    subtitle: 'Xếp ca chống trùng lịch, xuất bản ca & điểm thưởng giới thiệu ứng viên',
    icon: UserCheck,
  },
  {
    id: 'studio',
    group: 'governance',
    label: 'NEXO Studio',
    shortLabel: 'Studio',
    subtitle: 'Tự thiết kế biểu mẫu & ứng dụng quản lý không cần lập trình cho đội ngũ',
    icon: Blocks,
  },
  {
    id: 'sales_fmcg',
    group: 'core',
    label: 'Bán hàng FMCG & Đơn SO',
    shortLabel: 'Bán hàng SO',
    subtitle: 'Báo giá, Bảng giá đa tầng, Đơn SO, Giao từng phần/Backorder, Trả hàng Credit Note & Hoa hồng',
    icon: ShoppingCart,
  },
  {
    id: 'warehouse_wms',
    group: 'core',
    label: 'Kho vận WMS, HSD & XNT',
    shortLabel: 'Kho WMS',
    subtitle: 'Nhập PO / Xuất SO FEFO, Kệ Bin/Zone, Đa ĐVT Xé lẻ, Reserve/Wave Picking, Truy vết 2 chiều & Tuổi tồn',
    icon: Warehouse,
  },
  {
    id: 'cash_treasury',
    group: 'core',
    label: 'Két tiền mặt, Thu chi & Nộp tiền',
    shortLabel: 'Két & Quỹ',
    subtitle: 'Két tiền mặt chuỗi bán lẻ/F&B, Phiếu Thu/Chi công nợ 131/331, Kiểm đếm chốt ca & Nộp tiền về Tổng Cty',
    icon: Banknote,
  },
  {
    id: 'chain_ops',
    group: 'core',
    label: 'Bếp KDS, Định lượng & Điều chuyển',
    shortLabel: 'Chuỗi F&B',
    subtitle: 'Màn hình Bếp KDS & tách bill, Định lượng BoM Food Cost %, Điều chuyển Kho tổng ↔ Chi nhánh & Hủy hàng',
    icon: ChefHat,
  },
  {
    id: 'retail_loyalty',
    group: 'core',
    label: 'POS Bán lẻ, Loyalty & Khuyến mãi',
    shortLabel: 'Bán lẻ POS',
    subtitle: 'Quầy POS quét mã vạch, Đổi/Trả hàng, Thành viên tích điểm, Thẻ quà tặng 3387 & Happy Hour',
    icon: Award,
  },
  {
    id: 'chain_finance',
    group: 'core',
    label: 'P&L Chuỗi, TSCĐ, Min/Max & Đối soát',
    shortLabel: 'P&L Chuỗi',
    subtitle: 'Lãi/Lỗ P&L từng chi nhánh, Tái đặt hàng Min/Max, Khấu hao TSCĐ 211/214, Đối soát sàn & Tự động hóa',
    icon: BarChart3,
  },
  {
    id: 'store_ops',
    group: 'core',
    label: 'Kiểm kê Kho, Tem Mã vạch & SOP Ca',
    shortLabel: 'Kiểm kê & SOP',
    subtitle: 'Kiểm kê kho cân bằng TK 1381/3381, In tem mã vạch/cận date/tem ly F&B & Checklist ATTP',
    icon: ClipboardCheck,
  },
  {
    id: 'omnichannel_tax',
    group: 'core',
    label: 'QR Đặt món, Sàn Giao hàng & HĐĐT VAT',
    shortLabel: 'Đa kênh & VAT',
    subtitle: 'Đặt món QR tại bàn đẩy KDS, Gom đơn Grab/Shopee/Be & Hóa đơn Điện tử VAT (TK 1331/3331)',
    icon: QrCode,
  },
  {
    id: 'dms_franchise',
    group: 'core',
    label: 'Tuyến Sales FMCG (DMS) & Nhượng quyền',
    shortLabel: 'DMS & Đại lý',
    subtitle: 'Tuyến bán hàng T2–T7 check-in lên đơn SO, Khóa hạn mức nợ đại lý, Phí Royalty & Thưởng Rebate',
    icon: MapPin,
  },
  {
    id: 'accounting_gl',
    group: 'core',
    label: 'Kế toán & Công nợ 131/331',
    shortLabel: 'Kế toán',
    subtitle: 'Sổ cái TT200/TT133, Tuổi nợ & Bù trừ 131↔331, Lệnh chi loạt, Phân bổ 242, Tạm ứng 141 & Kết chuyển 911',
    icon: Scale,
  },
  {
    id: 'procurement_rfq',
    group: 'core',
    label: 'Mua hàng RFQ & PO',
    shortLabel: 'Mua hàng',
    subtitle: 'Đề xuất PR & Gom đơn, Giá HĐ NCC, RFQ/PO 3-Way Match, Trả hàng NCC, Landed Cost & Scorecard OTIF',
    icon: ShoppingBag,
  },
  {
    id: 'mrp_qc',
    group: 'core',
    label: 'Sản xuất (MRP) & QC',
    shortLabel: 'Sản xuất',
    subtitle: 'Định mức BoM, lệnh sản xuất tự định khoản & kiểm định chất lượng',
    icon: Factory,
  },
  {
    id: 'hrm_suite',
    group: 'core',
    label: 'Quản lý Nhân sự (HRM) Toàn diện',
    shortLabel: 'Nhân sự HRM',
    subtitle: 'Hồ sơ nhân viên, Sơ đồ phòng ban, Hợp đồng lao động, Chấm công, Nghỉ phép, Bảng lương BHXH/TNCN, Tuyển dụng & KPI',
    icon: Users,
  },
  {
    id: 'maintenance',
    group: 'industry',
    label: 'Bảo dưỡng Thiết bị',
    shortLabel: 'Bảo dưỡng',
    subtitle: 'Danh mục máy móc, phiếu sự cố/định kỳ Kanban & đồng bộ trạng thái tài sản',
    icon: Wrench,
  },
  {
    id: 'pos_restaurant',
    group: 'industry',
    label: 'POS Nhà hàng / F&B',
    shortLabel: 'POS F&B',
    subtitle: 'Sơ đồ bàn, gửi phiếu bếp, chuyển/gộp bàn & thanh toán ghi sổ',
    icon: UtensilsCrossed,
  },
  {
    id: 'rental',
    group: 'industry',
    label: 'Cho thuê (Rental)',
    shortLabel: 'Cho thuê',
    subtitle: 'Đặt lịch tài sản chống trùng ngày, quản lý tiền cọc & bàn giao',
    icon: CalendarClock,
  },
  {
    id: 'fleet',
    group: 'industry',
    label: 'Đội xe (Fleet)',
    shortLabel: 'Đội xe',
    subtitle: 'Theo dõi biển số, hạn đăng kiểm/bảo hiểm & chi phí xăng dầu',
    icon: Car,
  },
  {
    id: 'timesheet_budget',
    group: 'industry',
    label: 'Timesheet & Ngân sách',
    shortLabel: 'Ngân sách',
    subtitle: 'Chấm công giờ dự án Billable & cảnh báo vượt ngân sách phòng ban',
    icon: Clock,
  },
  {
    id: 'discuss',
    group: 'collab',
    label: 'Thảo luận & Họp Video',
    shortLabel: 'Thảo luận',
    subtitle: 'Kênh chat phòng ban, gọi thoại & họp Video trực tuyến chia sẻ màn hình',
    icon: MessageSquare,
  },
  {
    id: 'docs_sheets_esg',
    group: 'collab',
    label: 'Tài liệu, Bảng tính & ESG',
    shortLabel: 'Tài liệu',
    subtitle: 'Thư mục tài liệu, bảng tính trực tuyến xuất Excel & theo dõi chỉ số ESG',
    icon: FileSpreadsheet,
  },
  {
    id: 'knowledge_lms',
    group: 'collab',
    label: 'Kiến thức SOP & Học tập (LMS)',
    shortLabel: 'Kiến thức & Học tập',
    subtitle: 'Kho tài liệu SOP nội bộ & khóa học eLearning chấm điểm trắc nghiệm',
    icon: BookOpen,
  },
  {
    id: 'events_surveys',
    group: 'collab',
    label: 'Sự kiện & Khảo sát',
    shortLabel: 'Sự kiện & Khảo sát',
    subtitle: 'Quản lý khách mời, check-in vé QR 1 chạm & thống kê khảo sát',
    icon: CalendarDays,
  },
  {
    id: 'marketing_campaigns',
    group: 'marketing',
    label: 'Chiến dịch Marketing & ROAS',
    shortLabel: 'Chiến dịch MKT',
    subtitle: 'Quản trị chiến dịch đa kênh, ngân sách chi tiêu, lượt tiếp cận, Lead & hiệu quả ROAS',
    icon: Megaphone,
  },
  {
    id: 'marketing_trade_promo',
    group: 'marketing',
    label: 'Trade Marketing, POSM & Khuyến mãi',
    shortLabel: 'Trade & POSM',
    subtitle: 'Chương trình trưng bày điểm bán GT/MT/HoReCa, cấp phát POSM, Sampling & chiết khấu sản lượng',
    icon: Gift,
  },
  {
    id: 'marketing_content_social',
    group: 'marketing',
    label: 'Nội dung, Social Media & Lịch đăng bài',
    shortLabel: 'Content & Social',
    subtitle: 'Lịch biên tập Facebook/TikTok/Zalo OA, quy trình duyệt nội dung & chỉ số tương tác',
    icon: Film,
  },
  {
    id: 'marketing_crm_leads',
    group: 'marketing',
    label: 'Phễu Lead Marketing & Chuyển đổi Sales',
    shortLabel: 'Lead & Phễu MKT',
    subtitle: 'Thu thập Lead từ quảng cáo/Trade/Sự kiện, phân công Sales chăm sóc & chuyển đổi đơn SO',
    icon: UserPlus,
  },
];

interface ErpSuiteWorkspaceViewProps {
  activeSubModule: ErpSubModuleId;
  onSelectSubModule: (sub: ErpSubModuleId) => void;
  modulesConfig: ErpModulesConfig;
  onOpenAppLauncher: () => void;
  isManager: boolean;
  currentUserName?: string;
  autoJoinMeetRoomId?: string | null;
  onClearAutoJoinMeet?: () => void;
  onOpenInvestorRoomPreview?: (accessToken: string) => void;
  onNavigateWorkspaceTab?: (tab: WorkspaceNavTarget) => void;
  mobileInterlinkOpen?: boolean;
  onMobileInterlinkOpenChange?: (open: boolean) => void;
  defaultRoleHomeOpen?: boolean;
}

export const ErpSuiteWorkspaceView: React.FC<ErpSuiteWorkspaceViewProps> = ({
  activeSubModule,
  onSelectSubModule,
  modulesConfig,
  onOpenAppLauncher,
  isManager,
  currentUserName = 'Thành viên NEXO',
  autoJoinMeetRoomId,
  onClearAutoJoinMeet,
  onOpenInvestorRoomPreview,
  onNavigateWorkspaceTab,
  mobileInterlinkOpen,
  onMobileInterlinkOpenChange,
  defaultRoleHomeOpen = true,
}) => {
  const [roleHomeOpen, setRoleHomeOpen] = useState<boolean>(defaultRoleHomeOpen);
  const [setupInitialTab, setSetupInitialTab] = useState<MasterSetupTabId>('variables');
  const [setupSubView, setSetupSubView] = useState<'master' | 'production_gates'>('master');
  const [cashSubView, setCashSubView] = useState<'treasury' | 'payment_center'>('treasury');
  const [discussSubView, setDiscussSubView] = useState<'collab' | 'mail_center'>('collab');
  useEffect(() => {
    setRoleHomeOpen(defaultRoleHomeOpen);
  }, [defaultRoleHomeOpen]);
  const [state, setState] = useState<ErpSuiteState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [alertsBusy, setAlertsBusy] = useState(false);
  const [alertsNotice, setAlertsNotice] = useState<string | null>(null);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [driveBackupOpen, setDriveBackupOpen] = useState(false);
  const [customerFlowHubOpen, setCustomerFlowHubOpen] = useState(false);
  const [tvWarRoomOpen, setTvWarRoomOpen] = useState(false);
  const [proSuiteTab, setProSuiteTab] = useState<ExecutiveProTabId>('ai_scanner');
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<
    'all' | 'warehouse' | 'debt' | 'approval' | 'order'
  >('all');
  const [detailTarget, setDetailTarget] = useState<ErpDetailTarget | null>(null);
  const [linkPermissionNotice, setLinkPermissionNotice] = useState<string | null>(null);
  const [globalMeetInvites, setGlobalMeetInvites] = useState<
    Array<{ id: string; roomId: string; roomName: string; fromName: string; targetText: string; note: string }>
  >([]);
  const [dismissedGlobalInviteIds, setDismissedGlobalInviteIds] = useState<string[]>([]);
  const [pendingGlobalJoinRoomId, setPendingGlobalJoinRoomId] = useState<string | null>(null);
  const seenGlobalInviteRef = useRef<Set<string>>(new Set());
  const activeSubModuleRef = useRef<ErpSubModuleId>(activeSubModule);
  const inFlightSilentLoadRef = useRef<boolean>(false);
  const lastStateVersionRef = useRef<number>(0);
  const noticeTimerRef = useRef<number | null>(null);
  const [localInterlinkSheetOpen, setLocalInterlinkSheetOpen] = useState(false);
  const [recentModules, setRecentModules] = useState<ErpSubModuleId[]>(() => readRecentErpModules());
  const [navHistory, setNavHistory] = useState<{ stack: ErpSubModuleId[]; index: number }>({
    stack: [activeSubModule],
    index: 0,
  });
  const skipHistoryPushRef = useRef(false);
  const desktopMenuRef = useRef<HTMLDivElement | null>(null);
  const interlinkPopoverRef = useRef<HTMLDivElement | null>(null);
  const [interlinkPopoverOpen, setInterlinkPopoverOpen] = useState(false);
  const [subRibbonHidden, setSubRibbonHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('roar_erp_sub_ribbon_hidden_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleSubRibbonHidden = useCallback(() => {
    setSubRibbonHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('roar_erp_sub_ribbon_hidden_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const cloudHydratedRef = useRef(false);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const [roleWorkspaceMode, setRoleWorkspaceMode] = useState<CompactRoleWorkspaceId>('all');
  const [focusFullscreen, setFocusFullscreen] = useState<boolean>(false);
  const [pinnedModules, setPinnedModules] = useState<ErpSubModuleId[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ERP_PINNED_STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length > 0) return saved as ErpSubModuleId[];
    } catch {
      // ignore
    }
    return DEFAULT_PINNED_MODULES;
  });

  const togglePinModule = useCallback((modId: ErpSubModuleId) => {
    setPinnedModules((prev) => {
      const next = prev.includes(modId)
        ? prev.filter((id) => id !== modId)
        : [modId, ...prev].slice(0, 8);
      try {
        localStorage.setItem(ERP_PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const isInterlinkSheetOpen =
    typeof mobileInterlinkOpen === 'boolean' ? mobileInterlinkOpen : localInterlinkSheetOpen;
  const setInterlinkSheetOpen = useCallback(
    (open: boolean) => {
      if (onMobileInterlinkOpenChange) {
        onMobileInterlinkOpenChange(open);
      } else {
        setLocalInterlinkSheetOpen(open);
      }
    },
    [onMobileInterlinkOpenChange]
  );

  const scheduleCloudBackup = useCallback(
    (snapshot: ErpSuiteState) => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
      cloudSaveTimerRef.current = window.setTimeout(() => {
        saveErpCloudSnapshot(snapshot, currentUserName).catch(() => {
          // Silent background persistence; never blocks UI
        });
      }, 1800);
    },
    [currentUserName]
  );

  const mergeErpState = useCallback(
    (next: ErpSuiteState) => {
      setState((prev) => {
        const merged = prev ? { ...prev, ...next } : next;
        scheduleCloudBackup(merged);
        return merged;
      });
    },
    [scheduleCloudBackup]
  );

  const hydrateFromCloudIfAvailable = useCallback(async () => {
    if (cloudHydratedRef.current) return;
    cloudHydratedRef.current = true;
    try {
      const cloudSnapshot = await fetchErpCloudSnapshot();
      if (!cloudSnapshot || Object.keys(cloudSnapshot).length === 0) return;
      const hydrateRes = await memberAuthFetch('/api/erp/state/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: cloudSnapshot }),
      });
      const parsed = await safeReadApiJson<{ state?: ErpSuiteState }>(hydrateRes);
      if (!parsed.errorText && hydrateRes.ok && parsed.data?.state) {
        setState((prev) => (prev ? { ...prev, ...parsed.data!.state } : parsed.data!.state!));
      }
    } catch {
      // Cloud hydration is optional for unauthenticated or fresh sessions
    }
  }, []);

  const loadState = useCallback(
    async (silent = false) => {
      if (silent && inFlightSilentLoadRef.current) return;
      if (silent) {
        inFlightSilentLoadRef.current = true;
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        if (silent && lastStateVersionRef.current > 0) {
          const deltaRes = await memberAuthFetch(
            `/api/erp/state/delta?since=${lastStateVersionRef.current}`
          );
          const deltaParsed = await safeReadApiJson<{
            ok?: boolean;
            changed?: boolean;
            version?: number;
            state?: ErpSuiteState;
          }>(deltaRes);
          if (!deltaParsed.errorText && deltaRes.ok && deltaParsed.data?.ok) {
            if (typeof deltaParsed.data.version === 'number' && deltaParsed.data.version > 0) {
              lastStateVersionRef.current = deltaParsed.data.version;
            }
            if (deltaParsed.data.changed === false) {
              return;
            }
            if (deltaParsed.data.state) {
              setState((prev) =>
                prev ? { ...prev, ...deltaParsed.data!.state } : deltaParsed.data!.state!
              );
              return;
            }
          }
        }

        const res = await memberAuthFetch('/api/erp/extended/state');
        const { data, errorText } = await safeReadApiJson<{
          state?: ErpSuiteState;
          version?: number;
          error?: string;
        }>(res);
        if (!errorText && res.ok && data?.state) {
          if (typeof data.version === 'number' && data.version > 0) {
            lastStateVersionRef.current = data.version;
          }
          setState((prev) => (prev ? { ...prev, ...data.state } : data.state!));
          void hydrateFromCloudIfAvailable();
          return;
        }

        // Graceful fallback to core ERP state if extended route returned a transient server error
        if (res.status >= 500 || res.status === 404) {
          try {
            const fallbackRes = await memberAuthFetch('/api/erp/state');
            const fb = await safeReadApiJson<{
              state?: ErpSuiteState;
              version?: number;
              error?: string;
            }>(fallbackRes);
            if (!fb.errorText && fallbackRes.ok && fb.data?.state) {
              if (typeof fb.data.version === 'number' && fb.data.version > 0) {
                lastStateVersionRef.current = fb.data.version;
              }
              setState((prev) => (prev ? { ...prev, ...fb.data!.state } : fb.data!.state!));
              void hydrateFromCloudIfAvailable();
              return;
            }
          } catch {
            // Ignore secondary fallback failure and display primary error below
          }
        }

        if (!silent) {
          setError(errorText || 'Không tải được dữ liệu Trung tâm ERP.');
        }
      } catch {
        if (!silent) {
          setError('Không thể kết nối máy chủ ERP. Vui lòng kiểm tra kết nối mạng và thử lại.');
        }
      } finally {
        if (silent) {
          inFlightSilentLoadRef.current = false;
        } else {
          setLoading(false);
        }
      }
    },
    [hydrateFromCloudIfAvailable]
  );

  const handleRefreshStateSilent = useCallback(() => {
    void loadState(true);
  }, [loadState]);

  useEffect(() => {
    loadState(false);
  }, [loadState]);

  useEffect(() => {
    let refreshTimer: number | null = null;
    const unsubscribe = subscribeErpRealtime({
      onEvent: (ev) => {
        if (
          ev.type === 'order:web_to_erp' ||
          ev.type === 'order:erp_to_web' ||
          ev.type === 'erp:state_updated' ||
          ev.type === 'bridge:synced'
        ) {
          if (refreshTimer !== null) window.clearTimeout(refreshTimer);
          refreshTimer = window.setTimeout(() => {
            void loadState(true);
          }, 250);
        }
      },
    });
    return () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      unsubscribe();
    };
  }, [loadState]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', onGlobalKeyDown);
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!desktopMenuOpen && !interlinkPopoverOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (desktopMenuOpen && desktopMenuRef.current && !desktopMenuRef.current.contains(e.target as Node)) {
        setDesktopMenuOpen(false);
      }
      if (
        interlinkPopoverOpen &&
        interlinkPopoverRef.current &&
        !interlinkPopoverRef.current.contains(e.target as Node)
      ) {
        setInterlinkPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopMenuOpen(false);
        setInterlinkPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopMenuOpen, interlinkPopoverOpen]);

  const [demoRoleTick, setDemoRoleTick] = useState(0);
  useEffect(() => {
    return subscribeDemoRoleChange(() => {
      setDemoRoleTick((t) => t + 1);
      setRoleHomeOpen(true);
      void loadState(true);
    });
  }, [loadState]);

  useEffect(() => {
    const onOpenRoleHome = (evt: Event) => {
      const detail = (evt as CustomEvent<{ roleId?: string | null }>).detail;
      if (detail && detail.roleId !== undefined) {
        setActiveDemoRoleId(detail.roleId);
      }
      setRoleHomeOpen(true);
    };
    window.addEventListener(ERP_OPEN_ROLE_HOME_EVENT, onOpenRoleHome);
    return () => window.removeEventListener(ERP_OPEN_ROLE_HOME_EVENT, onOpenRoleHome);
  }, []);

  useEffect(() => {
    activeSubModuleRef.current = activeSubModule;
  }, [activeSubModule]);

  useEffect(() => {
    let active = true;
    const pollInvites = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await memberAuthFetch('/api/erp/discuss/meetings/invites');
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!Array.isArray(data?.invites)) return;
        const list = data.invites as Array<{
          id: string;
          roomId: string;
          roomName: string;
          fromName: string;
          targetText: string;
          note: string;
        }>;
        const hasNew = list.some((inv) => !seenGlobalInviteRef.current.has(inv.id));
        if (hasNew && seenGlobalInviteRef.current.size > 0 && activeSubModuleRef.current !== 'discuss') {
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(587.33, ctx.currentTime);
              osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
              gain.gain.setValueAtTime(0.06, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.42);
            }
          } catch {
            // ignore autoplay restrictions
          }
        }
        list.forEach((inv) => seenGlobalInviteRef.current.add(inv.id));
        setGlobalMeetInvites(list);
      } catch {
        // ignore transient network errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void pollInvites();
    };
    void pollInvites();
    const timer = window.setInterval(pollInvites, 20_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const showLinkNotice = useCallback((msg: string) => {
    setLinkPermissionNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setLinkPermissionNotice(null);
    }, 5500);
  }, []);

  const effectiveRbac = useMemo(
    () => resolveEffectiveErpRbac(state, isManager),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, isManager, demoRoleTick]
  );

  const hasFullAllAccess = useMemo(
    () =>
      effectiveRbac.roleId === 'ceo' ||
      effectiveRbac.roleId === 'system_admin' ||
      Boolean(effectiveRbac.accountSpec?.isSuperAdmin) ||
      (effectiveRbac.allowedModules as string[]).includes('ALL'),
    [effectiveRbac]
  );

  const handleOpenErpModule = useCallback(
    (sub: ErpSubModuleId): boolean => {
      if (!hasFullAllAccess && !isModuleAllowedForRbac(effectiveRbac, sub)) {
        const modLabel = ERP_MODULES.find((m) => m.id === sub)?.label || sub;
        showLinkNotice(
          `Vai trò "${effectiveRbac.roleName}" chưa được cấp quyền mở phân hệ "${modLabel}". Liên hệ Ban Giám đốc / Quản trị hệ thống để mở quyền.`
        );
        return false;
      }
      setLinkPermissionNotice(null);
      setRoleHomeOpen(false);
      onSelectSubModule(sub);
      return true;
    },
    [effectiveRbac, hasFullAllAccess, onSelectSubModule, showLinkNotice]
  );

  const handleOpenDetailGuarded = useCallback(
    (target: ErpDetailTarget): boolean => {
      const check = canRbacOpenDetailTarget(effectiveRbac, target, state);
      if (!check.allowed) {
        showLinkNotice(
          `Vai trò "${effectiveRbac.roleName}" chưa được cấp quyền xem trực tiếp ${check.requiredLabel}.`
        );
        return false;
      }
      setLinkPermissionNotice(null);
      setDetailTarget(target);
      return true;
    },
    [effectiveRbac, showLinkNotice, state]
  );

  useEffect(() => {
    const onDirectRecord = (evt: Event) => {
      const req = (evt as CustomEvent<ErpDirectRecordRequest>).detail;
      if (!req) return;
      if (req.target) {
        handleOpenDetailGuarded(req.target);
        return;
      }
      if (req.code && state) {
        const resolved = resolveTargetByCode(state, req.code);
        if (resolved?.target) {
          handleOpenDetailGuarded(resolved.target);
          return;
        }
      }
      if (req.fallbackModule) {
        handleOpenErpModule(req.fallbackModule);
        return;
      }
      if (req.code) {
        showLinkNotice(`Không tìm thấy hồ sơ chứng từ "${req.code}" trong dữ liệu ERP hiện tại.`);
      }
    };

    const onDirectModule = (evt: Event) => {
      const detail = (evt as CustomEvent<{ moduleId?: ErpSubModuleId }>).detail;
      if (detail?.moduleId) {
        handleOpenErpModule(detail.moduleId);
      }
    };

    window.addEventListener(ERP_DIRECT_OPEN_RECORD_EVENT, onDirectRecord);
    window.addEventListener(ERP_DIRECT_NAVIGATE_MODULE_EVENT, onDirectModule);
    return () => {
      window.removeEventListener(ERP_DIRECT_OPEN_RECORD_EVENT, onDirectRecord);
      window.removeEventListener(ERP_DIRECT_NAVIGATE_MODULE_EVENT, onDirectModule);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [handleOpenDetailGuarded, handleOpenErpModule, showLinkNotice, state]);

  const allEnabledModuleIds = useMemo(
    () =>
      hasFullAllAccess
        ? ERP_MODULES.map((m) => m.id)
        : ERP_MODULES.filter((m) => !modulesConfig.disabledModules?.includes(m.id)).map((m) => m.id),
    [modulesConfig.disabledModules, hasFullAllAccess]
  );

  const effectiveIsManager = useMemo(() => {
    if (!effectiveRbac.isDemoImpersonating) return isManager;
    return Boolean(
      effectiveRbac.canApproveOrders ||
        effectiveRbac.canClosePeriod ||
        effectiveRbac.roleId === 'ceo' ||
        effectiveRbac.roleId === 'system_admin' ||
        effectiveRbac.roleId === 'it_admin'
    );
  }, [effectiveRbac, isManager]);

  const disabledSet = useMemo(
    () => new Set(modulesConfig.disabledModules || []),
    [modulesConfig.disabledModules]
  );

  const visibleModules = useMemo(() => {
    if (hasFullAllAccess) return ERP_MODULES;
    const filtered = ERP_MODULES.filter((m) => {
      if (disabledSet.has(m.id)) return false;
      if (m.id === 'enterprise_suite' && effectiveRbac.isDemoImpersonating) return true;
      return isModuleAllowedForRbac(effectiveRbac, m.id);
    });
    return filtered.length > 0 ? filtered : ERP_MODULES;
  }, [disabledSet, effectiveRbac, hasFullAllAccess]);

  const effectiveActive: ErpSubModuleId = visibleModules.some((m) => m.id === activeSubModule)
    ? activeSubModule
    : visibleModules[0].id;

  const activeDef = ERP_MODULES.find((m) => m.id === effectiveActive) || ERP_MODULES[0];
  const ActiveIcon = activeDef.icon;

  const activeGroupDef =
    ERP_GROUPS.find((g) => g.key === activeDef.group) || ERP_GROUPS[0];

  const siblingModules = useMemo(
    () => visibleModules.filter((m) => m.group === activeDef.group),
    [visibleModules, activeDef.group]
  );

  // Live pending counts per module
  const pendingCounts = useMemo<Partial<Record<ErpSubModuleId, number>>>(() => {
    if (!state) return {};
    const nowMid = new Date();
    nowMid.setHours(0, 0, 0, 0);
    const pendingTransfers = (state.warehouseTransfers || []).filter(
      (t) => t.status === 'pending'
    ).length;
    const expiryAlerts = (state.stockLots || []).filter((l) => {
      if (l.qtyOnHand <= 0 || !l.expiryDate) return false;
      const diffDays = Math.round(
        (new Date(l.expiryDate + 'T00:00:00').getTime() - nowMid.getTime()) / 86400_000
      );
      return diffDays <= 45;
    }).length;
    const openDebts = (state.debtEntries || []).filter((d) => d.status !== 'paid').length;
    const pendingSos = (state.salesOrders || []).filter(
      (s) => s.status === 'confirmed' || s.status === 'draft'
    ).length;
    const pendingRemittances = (state.storeRemittances || []).filter(
      (r) => r.status === 'pending_confirm'
    ).length;
    const activeKdsAndTransfers =
      (state.kdsTickets || []).filter((k) => k.status !== 'served').length +
      (state.branchTransfers || []).filter((t) => t.status === 'requested' || t.status === 'in_transit').length;
    const unmatchedRecons = (state.bankReconciliations || []).filter(
      (r) => r.status === 'unmatched'
    ).length;
    const openStocktakes = (state.stocktakes || []).filter((s) => s.status === 'counting').length;
    const activeDeliveries = (state.deliveryOrders || []).filter(
      (d) => d.status === 'new' || d.status === 'preparing' || d.status === 'driver_pickup'
    ).length;
    const pendingDmsVisits = (state.dmsRoutes || [])
      .flatMap((r) => r.visits)
      .filter((v) => v.status === 'planned').length;

    return {
      sales_fmcg: pendingSos,
      warehouse_wms: pendingTransfers + expiryAlerts,
      cash_treasury: pendingRemittances,
      chain_ops: activeKdsAndTransfers,
      chain_finance: unmatchedRecons,
      store_ops: openStocktakes,
      omnichannel_tax: activeDeliveries,
      dms_franchise: pendingDmsVisits,
      accounting_gl: openDebts,
      approvals: (state.approvals || []).filter(
        (a) =>
          a.status === 'pending_l1' ||
          a.status === 'pending_l2' ||
          a.status === 'pending_l3' ||
          a.status === 'needs_revision'
      ).length,
      esign: (state.esignDocs || []).filter((d) => d.status === 'pending').length,
      mrp_qc: (state.manufacturingOrders || []).filter((m) => m.status !== 'done').length,
      maintenance: (state.maintenanceRequests || []).filter((r) => r.stage !== 'done').length,
      hrm_suite: (state.leaveRequests || []).filter((l) => l.status === 'pending').length,
      planning_referrals: (state.shiftPlans || []).filter((s) => !s.published).length,
    };
  }, [state]);

  // Smart Automated Alerts Center (AR overdue, Expired/Near-Expiry Lots, Low-Stock SKUs, Overdue POs, 3-Way Mismatch)
  const smartAlerts = useMemo(() => {
    if (!state) return [];
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowMid = new Date(`${todayIso}T00:00:00`).getTime();
    const list: Array<{
      id: string;
      severity: 'critical' | 'warning';
      group: 'warehouse' | 'debt' | 'approval' | 'order';
      category: string;
      title: string;
      detail: string;
      moduleId: ErpSubModuleId;
      target?: ErpDetailTarget;
    }> = [];

    // 1. Overdue & Due-Soon AR 131 / AP 331 Debts (1-click drill-in to Debt Drawer)
    for (const d of state.debtEntries || []) {
      if (d.status === 'paid' || d.remainingAmountVnd <= 0) continue;
      const diffDays = Math.floor((nowMid - new Date(`${d.dueDate}T00:00:00`).getTime()) / 86400_000);
      const isAr = d.type === 'receivable';
      if (diffDays > 0) {
        list.push({
          id: `debt_od_${d.id}`,
          severity: diffDays > 15 ? 'critical' : 'warning',
          group: 'debt',
          category: isAr ? 'Quá hạn AR 131' : 'Quá hạn AP 331',
          title: `${d.partnerName} quá hạn ${diffDays} ngày (${d.code})`,
          detail: `${isAr ? 'Còn phải thu' : 'Còn phải trả'} ${Math.round(d.remainingAmountVnd).toLocaleString('vi-VN')} đ · Hạn ${d.dueDate}`,
          moduleId: 'accounting_gl',
          target: { type: 'debt', id: d.id },
        });
      } else if (diffDays >= -3) {
        list.push({
          id: `debt_soon_${d.id}`,
          severity: 'warning',
          group: 'debt',
          category: isAr ? 'Sắp hạn AR 131' : 'Sắp hạn AP 331',
          title: `${d.partnerName} sắp đến hạn (${d.dueDate})`,
          detail: `Dư nợ ${Math.round(d.remainingAmountVnd).toLocaleString('vi-VN')} đ · Chứng từ ${d.sourceDocCode}`,
          moduleId: 'accounting_gl',
          target: { type: 'debt', id: d.id },
        });
      }
    }

    // 2. Expired or Near-Expiry Stock Lots (<= 30 days)
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand <= 0 || !lot.expiryDate) continue;
      const daysLeft = Math.floor((new Date(`${lot.expiryDate}T00:00:00`).getTime() - nowMid) / 86400_000);
      if (daysLeft <= 30) {
        list.push({
          id: `lot_exp_${lot.id}`,
          severity: daysLeft < 0 ? 'critical' : 'warning',
          group: 'warehouse',
          category: 'Cảnh báo HSD',
          title:
            daysLeft < 0
              ? `Lô ${lot.lotNumber} (${lot.sku}) ĐÃ HẾT HẠN ${Math.abs(daysLeft)} ngày`
              : `Lô ${lot.lotNumber} (${lot.sku}) còn ${daysLeft} ngày HSD`,
          detail: `Tồn ${lot.qtyOnHand} ${lot.unit} tại ${lot.warehouseName} · HSD ${lot.expiryDate}`,
          moduleId: 'warehouse_wms',
        });
      }
    }

    // 3. Pending Inbound / Outbound Warehouse Transfers (1-click drill-in)
    for (const tr of state.warehouseTransfers || []) {
      if (tr.status !== 'pending') continue;
      const dirLabel =
        tr.direction === 'inbound_po'
          ? 'Nhập kho PO'
          : tr.direction === 'outbound_so'
            ? 'Xuất kho SO'
            : 'Chuyển kho nội bộ';
      list.push({
        id: `tr_pend_${tr.id}`,
        severity: tr.priority === 'urgent' ? 'critical' : 'warning',
        group: 'warehouse',
        category: dirLabel,
        title: `Phiếu ${tr.code} chờ thủ kho xử lý (${tr.sourceDocCode})`,
        detail: `${tr.partnerName} · Kho ${tr.warehouseName} · Ngày DK ${tr.scheduledDate}`,
        moduleId: 'warehouse_wms',
        target: { type: 'transfer', id: tr.id },
      });
    }

    // 4. Low-Stock SKUs below minStockQty
    const stockBySku = new Map<string, number>();
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand > 0 && (!lot.expiryDate || lot.expiryDate >= todayIso)) {
        stockBySku.set(lot.sku, (stockBySku.get(lot.sku) || 0) + lot.qtyOnHand);
      }
    }
    for (const prod of state.productCatalog || []) {
      if (!prod.active || prod.productType === 'service' || prod.minStockQty <= 0) continue;
      const cur = stockBySku.get(prod.sku) || 0;
      if (cur < prod.minStockQty) {
        list.push({
          id: `low_${prod.id}`,
          severity: cur === 0 ? 'critical' : 'warning',
          group: 'warehouse',
          category: 'Tồn tối thiểu',
          title: `${prod.sku} — ${prod.name} dưới định mức`,
          detail: `Khả dụng ${cur} / Định mức ${prod.minStockQty} ${prod.unit} · NCC: ${prod.defaultVendor || 'Chưa gán'}`,
          moduleId: 'procurement_rfq',
        });
      }
    }

    // 5. Pending Multi-Level Approvals (1-click drill-in)
    for (const ap of state.approvals || []) {
      if (ap.status === 'approved' || ap.status === 'rejected') continue;
      list.push({
        id: `ap_pend_${ap.id}`,
        severity: ap.status === 'needs_revision' ? 'warning' : 'critical',
        group: 'approval',
        category: 'Chờ phê duyệt',
        title: `${ap.code} — ${ap.title}`,
        detail: `${ap.requesterName} (${ap.department}) · Giá trị ${Math.round(ap.amountVnd || 0).toLocaleString('vi-VN')} đ`,
        moduleId: 'approvals',
        target: { type: 'approval', id: ap.id },
      });
    }

    // 6. Overdue POs, 3-Way Mismatch & Draft Sales Orders awaiting confirmation
    for (const po of state.rfqs || []) {
      if (po.threeWayStatus === 'discrepancy') {
        list.push({
          id: `po_3w_${po.id}`,
          severity: 'critical',
          group: 'order',
          category: 'Đối chiếu 3 chiều',
          title: `Đơn mua ${po.code} lệch 3 chiều (PO ≠ Nhập kho ≠ Hóa đơn)`,
          detail: `NCC ${po.vendorName || '—'} · Giá trị ${Math.round(po.totalVnd || 0).toLocaleString('vi-VN')} đ`,
          moduleId: 'procurement_rfq',
          target: { type: 'rfq', id: po.id },
        });
      } else if (po.status === 'po_issued' && po.expectedDate && po.expectedDate < todayIso) {
        list.push({
          id: `po_late_${po.id}`,
          severity: 'warning',
          group: 'order',
          category: 'PO trễ giao',
          title: `Đơn mua ${po.code} quá hạn giao dự kiến (${po.expectedDate})`,
          detail: `NCC ${po.vendorName || '—'} · ${po.itemName}`,
          moduleId: 'procurement_rfq',
          target: { type: 'rfq', id: po.id },
        });
      }
    }

    for (const so of state.salesOrders || []) {
      if (so.status === 'draft') {
        list.push({
          id: `so_draft_${so.id}`,
          severity: 'warning',
          group: 'order',
          category: 'Đơn SO Nháp',
          title: `Đơn bán ${so.code} (${so.customerName}) đang ở trạng thái Nháp`,
          detail: `Giá trị ${Math.round(so.totalVnd || 0).toLocaleString('vi-VN')} đ · Kho ${so.warehouseName}`,
          moduleId: 'sales_fmcg',
          target: { type: 'so', id: so.id },
        });
      }
    }

    return list.sort((a, b) => (a.severity === 'critical' ? -1 : 1) - (b.severity === 'critical' ? -1 : 1));
  }, [state]);

  const handleAutoScheduleAlerts = async () => {
    setAlertsBusy(true);
    setAlertsNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/alerts/auto-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        createdCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setAlertsNotice(errorText || 'Không thể tự động tạo lịch nhắc việc.');
      } else {
        if (data?.state) mergeErpState(data.state);
        setAlertsNotice(
          data?.createdCount && data.createdCount > 0
            ? `Đã tự động tạo ${data.createdCount} lịch nhắc việc mới cho các cảnh báo quá hạn / sắp hết HSD / thiếu tồn.`
            : 'Tất cả cảnh báo hiện tại đều đã có lịch nhắc việc theo dõi.'
        );
      }
    } catch {
      setAlertsNotice('Lỗi kết nối khi tạo lịch nhắc việc tự động.');
    } finally {
      setAlertsBusy(false);
    }
  };

  // Live Cross-Module Action Queue summary
  const actionQueue = useMemo(() => {
    if (!state) return [];
    const items: Array<{
      id: ErpSubModuleId;
      label: string;
      count: number;
      tone: string;
    }> = [
      {
        id: 'warehouse_wms',
        label: 'Kho PO/SO & HSD',
        count: pendingCounts.warehouse_wms || 0,
        tone: 'text-rose-600 dark:text-rose-400',
      },
      {
        id: 'cash_treasury',
        label: 'Nộp tiền CH',
        count: pendingCounts.cash_treasury || 0,
        tone: 'text-emerald-700 dark:text-emerald-400',
      },
      {
        id: 'chain_ops',
        label: 'KDS & Điều chuyển',
        count: pendingCounts.chain_ops || 0,
        tone: 'text-orange-600 dark:text-orange-400',
      },
      {
        id: 'chain_finance',
        label: 'Đối soát Sàn/NH',
        count: pendingCounts.chain_finance || 0,
        tone: 'text-indigo-600 dark:text-indigo-400',
      },
      {
        id: 'store_ops',
        label: 'Kiểm kê kho',
        count: pendingCounts.store_ops || 0,
        tone: 'text-teal-600 dark:text-teal-400',
      },
      {
        id: 'omnichannel_tax',
        label: 'Đơn Giao hàng',
        count: pendingCounts.omnichannel_tax || 0,
        tone: 'text-emerald-600 dark:text-emerald-400',
      },
      {
        id: 'accounting_gl',
        label: 'Công nợ 131/331',
        count: pendingCounts.accounting_gl || 0,
        tone: 'text-amber-600 dark:text-amber-400',
      },
      {
        id: 'sales_fmcg',
        label: 'SO chờ xuất',
        count: pendingCounts.sales_fmcg || 0,
        tone: 'text-sky-600 dark:text-sky-400',
      },
      {
        id: 'approvals',
        label: 'Chờ duyệt',
        count: pendingCounts.approvals || 0,
        tone: 'text-amber-600 dark:text-amber-400',
      },
      {
        id: 'esign',
        label: 'Chờ ký số',
        count: pendingCounts.esign || 0,
        tone: 'text-sky-600 dark:text-sky-400',
      },
      {
        id: 'mrp_qc',
        label: 'Lệnh SX',
        count: pendingCounts.mrp_qc || 0,
        tone: 'text-indigo-600 dark:text-indigo-400',
      },
    ];
    return items.filter((item) => !disabledSet.has(item.id));
  }, [disabledSet, pendingCounts, state]);

  // Grouped directory for Desktop Popover & Mobile Bottom Sheet
  const pickerGroups = useMemo<Array<MobilePickerGroup<ErpSubModuleId>>>(() => {
    return ERP_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      items: visibleModules
        .filter((m) => m.group === g.key)
        .map((m) => ({
          id: m.id,
          label: m.label,
          subtitle: m.subtitle,
          badgeCount: pendingCounts[m.id] || 0,
          icon: m.icon,
        })),
    })).filter((g) => g.items.length > 0);
  }, [visibleModules, pendingCounts]);

  const filteredDesktopGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return pickerGroups;
    return pickerGroups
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
  }, [pickerGroups, menuQuery]);

  const commandModules = useMemo(() => {
    const groupMap = new Map(ERP_GROUPS.map((g) => [g.key, g.label]));
    return visibleModules.map((m) => ({
      id: m.id,
      label: m.label,
      subtitle: m.subtitle,
      groupLabel: groupMap.get(m.group) || 'ERP NEXO',
    }));
  }, [visibleModules]);

  // Global cross-module ERP search
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !state) return [];
    const hits: Array<{
      key: string;
      code: string;
      title: string;
      moduleId: ErpSubModuleId;
      moduleLabel: string;
      detail?: ErpDetailTarget;
    }> = [];

    for (const a of state.approvals || []) {
      if (a.code.toLowerCase().includes(q) || a.title.toLowerCase().includes(q)) {
        hits.push({
          key: a.id,
          code: a.code,
          title: a.title,
          moduleId: 'approvals',
          moduleLabel: 'Phê duyệt',
          detail: { type: 'approval', id: a.id },
        });
      }
    }
    for (const d of state.esignDocs || []) {
      if (d.code.toLowerCase().includes(q) || d.title.toLowerCase().includes(q)) {
        hits.push({
          key: d.id,
          code: d.code,
          title: d.title,
          moduleId: 'esign',
          moduleLabel: 'Ký tên điện tử',
          detail: { type: 'esign', id: d.id },
        });
      }
    }
    for (const m of state.manufacturingOrders || []) {
      if (m.code.toLowerCase().includes(q) || m.productName.toLowerCase().includes(q)) {
        hits.push({
          key: m.id,
          code: m.code,
          title: m.productName,
          moduleId: 'mrp_qc',
          moduleLabel: 'Sản xuất MRP',
          detail: { type: 'mo', id: m.id },
        });
      }
    }
    for (const j of state.journalEntries || []) {
      if (j.code.toLowerCase().includes(q) || j.description.toLowerCase().includes(q)) {
        hits.push({
          key: j.id,
          code: j.code,
          title: j.description,
          moduleId: 'accounting_gl',
          moduleLabel: 'Kế toán Sổ cái',
          detail: { type: 'journal', id: j.id },
        });
      }
    }
    for (const so of state.salesOrders || []) {
      if (so.code.toLowerCase().includes(q) || so.customerName.toLowerCase().includes(q)) {
        hits.push({
          key: so.id,
          code: so.code,
          title: `${so.customerName} (${so.lines.length} SKU)`,
          moduleId: 'sales_fmcg',
          moduleLabel: 'Bán hàng FMCG',
          detail: { type: 'so', id: so.id },
        });
      }
    }
    for (const tr of state.warehouseTransfers || []) {
      if (
        tr.code.toLowerCase().includes(q) ||
        tr.sourceDocCode.toLowerCase().includes(q) ||
        tr.partnerName.toLowerCase().includes(q)
      ) {
        hits.push({
          key: tr.id,
          code: tr.code,
          title: `${tr.partnerName} · ${tr.sourceDocCode}`,
          moduleId: 'warehouse_wms',
          moduleLabel: 'Kho WMS',
          detail: { type: 'transfer', id: tr.id },
        });
      }
    }
    for (const dbEntry of state.debtEntries || []) {
      if (
        dbEntry.code.toLowerCase().includes(q) ||
        dbEntry.partnerName.toLowerCase().includes(q) ||
        dbEntry.sourceDocCode.toLowerCase().includes(q)
      ) {
        hits.push({
          key: dbEntry.id,
          code: dbEntry.code,
          title: `${dbEntry.type === 'receivable' ? 'Phải thu 131' : 'Phải trả 331'} — ${dbEntry.partnerName}`,
          moduleId: 'accounting_gl',
          moduleLabel: 'Công nợ Kế toán',
          detail: { type: 'debt', id: dbEntry.id },
        });
      }
    }
    for (const rem of state.storeRemittances || []) {
      if (
        rem.code.toLowerCase().includes(q) ||
        rem.fromVaultName.toLowerCase().includes(q) ||
        rem.submittedBy.toLowerCase().includes(q)
      ) {
        hits.push({
          key: rem.id,
          code: rem.code,
          title: `Nộp tiền: ${rem.fromVaultName} → ${rem.toVaultName}`,
          moduleId: 'cash_treasury',
          moduleLabel: 'Két & Nộp tiền',
        });
      }
    }
    for (const tx of state.cashTransactions || []) {
      if (
        tx.code.toLowerCase().includes(q) ||
        tx.counterpartyName.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q)
      ) {
        hits.push({
          key: tx.id,
          code: tx.code,
          title: `${tx.direction === 'in' ? 'Phiếu Thu' : 'Phiếu Chi'} — ${tx.counterpartyName}`,
          moduleId: 'cash_treasury',
          moduleLabel: 'Két & Sổ quỹ',
          detail: { type: 'cash', id: tx.id },
        });
      }
    }
    for (const r of state.rfqs || []) {
      if (r.code.toLowerCase().includes(q) || r.itemName.toLowerCase().includes(q)) {
        hits.push({
          key: r.id,
          code: r.code,
          title: r.itemName,
          moduleId: 'procurement_rfq',
          moduleLabel: 'Mua hàng RFQ',
          detail: { type: 'rfq', id: r.id },
        });
      }
    }
    for (const mr of state.maintenanceRequests || []) {
      if (mr.code.toLowerCase().includes(q) || mr.equipmentName.toLowerCase().includes(q)) {
        hits.push({
          key: mr.id,
          code: mr.code,
          title: `${mr.equipmentName} — ${mr.issueSummary}`,
          moduleId: 'maintenance',
          moduleLabel: 'Bảo dưỡng',
          detail: { type: 'maintenance', id: mr.id },
        });
      }
    }
    for (const doc of state.workspaceDocs || []) {
      if (doc.title.toLowerCase().includes(q)) {
        hits.push({
          key: doc.id,
          code: doc.fileType.toUpperCase(),
          title: doc.title,
          moduleId: 'docs_sheets_esg',
          moduleLabel: 'Tài liệu',
        });
      }
    }
    return hits.slice(0, 8);
  }, [globalQuery, state]);

  const activityLogs = state?.activityLogs || [];

  useEffect(() => {
    setRecentModules(pushRecentErpModule(effectiveActive));
    if (skipHistoryPushRef.current) {
      skipHistoryPushRef.current = false;
      return;
    }
    setNavHistory((prev) => {
      const currentHead = prev.stack[prev.index];
      if (currentHead === effectiveActive) return prev;
      const truncated = prev.stack.slice(0, prev.index + 1);
      const nextStack = [...truncated, effectiveActive].slice(-20);
      return { stack: nextStack, index: nextStack.length - 1 };
    });
  }, [effectiveActive]);

  const canGoBack = navHistory.index > 0;
  const canGoForward = navHistory.index < navHistory.stack.length - 1;

  const handleGoBack = useCallback(() => {
    if (navHistory.index <= 0) return;
    const nextIdx = navHistory.index - 1;
    const target = navHistory.stack[nextIdx];
    if (!target) return;
    skipHistoryPushRef.current = true;
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    onSelectSubModule(target);
  }, [navHistory, onSelectSubModule]);

  const handleGoForward = useCallback(() => {
    if (navHistory.index >= navHistory.stack.length - 1) return;
    const nextIdx = navHistory.index + 1;
    const target = navHistory.stack[nextIdx];
    if (!target) return;
    skipHistoryPushRef.current = true;
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    onSelectSubModule(target);
  }, [navHistory, onSelectSubModule]);

  const activeAccent = TOOLBAR_ACCENT_STYLES[ERP_MODULE_ACCENT[effectiveActive] || 'blue'];

  const visibleModuleById = useMemo(() => {
    const map = new Map<ErpSubModuleId, ErpModuleTabDef>();
    visibleModules.forEach((m) => map.set(m.id, m));
    return map;
  }, [visibleModules]);

  const firstModuleByGroup = useMemo(() => {
    const map = new Map<ErpGroupKey, ErpSubModuleId>();
    for (const m of visibleModules) {
      if (!map.has(m.group)) map.set(m.group, m.id);
    }
    return map;
  }, [visibleModules]);

  const activeWorkflowSteps = useMemo(() => {
    const meta = ERP_INTERLINK_GRAPH[effectiveActive];
    const flow = meta ? ERP_WORKFLOW_FLOWS[meta.flowId] : undefined;
    if (!flow) return [];
    return flow.steps.filter((s) => visibleModuleById.has(s.moduleId));
  }, [effectiveActive, visibleModuleById]);

  const recentModuleItems = useMemo(() => {
    return recentModules
      .filter((id) => id !== effectiveActive && visibleModuleById.has(id))
      .slice(0, 4)
      .map((id) => visibleModuleById.get(id)!);
  }, [recentModules, effectiveActive, visibleModuleById]);

  const nonZeroQueue = useMemo(
    () => (state ? actionQueue.filter((item) => item.count > 0) : []),
    [state, actionQueue]
  );

  return (
    <div
      className={
        focusFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-50 p-3 dark:bg-slate-950 space-y-1.5'
          : 'space-y-1.5'
      }
    >
      {/* ===================================================================== */}
      {/* DESKTOP ULTRA-COMPACT UNIFIED ERP COMMAND DOCK (MAX 2 SLIM ROWS)      */}
      {/* ===================================================================== */}
      <div className="hidden md:block rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Row 1: Single Slim Command Bar (h-9.5) */}
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          {/* Left: Apps · Home · Back/Fwd · Module Switcher · Reports 360 · AI */}
          <div className="flex items-center gap-1 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onOpenAppLauncher}
              title="Kho Ứng dụng ERP (Tất cả phân hệ & Cài đặt)"
              aria-label="Kho Ứng dụng ERP"
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-indigo-600 px-2 text-[11px] font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Grid2x2 className="h-3.5 w-3.5 shrink-0" />
              <span>Ứng dụng</span>
            </button>

            <button
              type="button"
              onClick={() => setRoleHomeOpen((v) => !v)}
              title="Bàn làm việc ROAR Coffee theo Vai trò"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                roleHomeOpen
                  ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Home className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Bàn làm việc</span>
            </button>

            {!roleHomeOpen && (
              <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-950 shrink-0">
                <button
                  type="button"
                  onClick={handleGoBack}
                  disabled={!canGoBack}
                  title="Quay lại phân hệ trước"
                  aria-label="Quay lại phân hệ trước"
                  className="flex h-7 w-6 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleGoForward}
                  disabled={!canGoForward}
                  title="Tiến tới phân hệ sau"
                  aria-label="Tiến tới phân hệ sau"
                  className="flex h-7 w-6 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {!roleHomeOpen && (
              <div className="relative shrink-0" ref={desktopMenuRef}>
                <button
                  type="button"
                  title={activeDef.label}
                  onClick={() => {
                    setDesktopMenuOpen((v) => !v);
                    setMenuQuery('');
                  }}
                  className={`inline-flex h-7 max-w-[185px] items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${activeAccent.switcherBtn}`}
                >
                  <ActiveIcon className={`h-3.5 w-3.5 shrink-0 ${activeAccent.iconText}`} />
                  <span className="truncate">{activeDef.shortLabel}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 opacity-70 transition-transform ${
                      desktopMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {desktopMenuOpen && (
                  <div className="absolute left-0 top-9 z-40 w-[700px] max-w-[calc(100vw-3rem)] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          autoFocus
                          value={menuQuery}
                          onChange={(e) => setMenuQuery(e.target.value)}
                          placeholder="Chuyển nhanh phân hệ ERP..."
                          className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopMenuOpen(false);
                          onOpenAppLauncher();
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                      >
                        <Grid2x2 className="h-3.5 w-3.5" />
                        Kho ứng dụng đầy đủ
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
                      {filteredDesktopGroups.map((group) => {
                        const grpStyle =
                          TOOLBAR_ACCENT_STYLES[
                            ERP_GROUP_ACCENT[(group.key as ErpGroupKey) || 'core'] || 'blue'
                          ];
                        return (
                          <div key={group.key} className="space-y-1">
                            <div className={`px-2 py-1 text-[11px] font-bold ${grpStyle.groupText}`}>
                              {group.label}
                            </div>
                            {group.items.map((item) => {
                              const Icon = item.icon;
                              const isCurrent = item.id === effectiveActive;
                              const modAccent =
                                TOOLBAR_ACCENT_STYLES[ERP_MODULE_ACCENT[item.id] || 'blue'];
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    handleOpenErpModule(item.id);
                                    setDesktopMenuOpen(false);
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                                    isCurrent
                                      ? modAccent.dropdownActive
                                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {Icon && (
                                      <Icon
                                        className={`h-3.5 w-3.5 shrink-0 ${
                                          isCurrent ? 'text-current' : modAccent.iconText
                                        }`}
                                      />
                                    )}
                                    <span className="font-medium truncate">{item.label}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                                      <span
                                        className={`font-mono-num text-[11px] font-semibold tabular-nums ${
                                          isCurrent
                                            ? 'text-amber-200'
                                            : 'text-amber-600 dark:text-amber-400'
                                        }`}
                                      >
                                        {item.badgeCount}
                                      </span>
                                    )}
                                    {isCurrent && <Check className="h-3.5 w-3.5" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setRoleHomeOpen(false);
                handleOpenErpModule('reports_hub');
              }}
              title="Trung tâm Báo cáo Tổng hợp 360° (Bán hàng, Kho, Mua hàng, Tuyến, Hợp đồng, Thu Chi)"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                !roleHomeOpen && effectiveActive === 'reports_hub'
                  ? 'border-[#00552B] bg-[#00552B] text-white dark:border-emerald-500 dark:bg-emerald-600 dark:text-white'
                  : 'border-emerald-200/80 bg-emerald-50/60 text-[#00552B] hover:bg-emerald-100/70 dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Báo cáo 360°</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoleHomeOpen(false);
                handleOpenErpModule('roastery_pro_ops');
              }}
              title="Xưởng Rang, Kho QR & Tài Chính Pro (Web Sync, Giá vốn rang, VietQR, Sao kê Excel)"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                !roleHomeOpen && effectiveActive === 'roastery_pro_ops'
                  ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                  : 'border-amber-200/90 bg-amber-50/70 text-amber-800 hover:bg-amber-100/80 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950'
              }`}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Xưởng Rang Pro</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProSuiteTab('ai_scanner');
                setRoleHomeOpen(false);
                handleOpenErpModule('executive_pro');
              }}
              title="AI Quét Hóa Đơn, Dự báo Đứt hàng, Tuổi nợ, Lương & OKR"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                !roleHomeOpen && effectiveActive === 'executive_pro'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden xl:inline">AI Pro</span>
            </button>
          </div>

          {/* Right: Compact Search + Primary Create + Inline Module Settings/Export + Flat Utilities */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative w-36 xl:w-48 shrink">
              <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Tìm chứng từ..."
                className="h-7 w-full rounded-md border border-slate-200 bg-slate-50/70 pl-7 pr-11 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {globalQuery ? (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="Xóa từ khóa"
                  className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  title="Mở Bảng lệnh nhanh (Ctrl+K)"
                  className="absolute right-1 top-1 inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1 py-0.5 font-mono-num text-[10px] font-medium text-slate-500 hover:border-indigo-300 hover:text-indigo-600 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                >
                  <Command className="h-2.5 w-2.5" />
                  <span>K</span>
                </button>
              )}
              {searchResults.length > 0 && (
                <div className="absolute right-0 top-8 z-40 w-80 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {searchResults.map((hit) => (
                    <button
                      key={hit.key}
                      type="button"
                      onClick={() => {
                        if (hit.detail) {
                          handleOpenDetailGuarded(hit.detail);
                        } else {
                          handleOpenErpModule(hit.moduleId);
                        }
                        setGlobalQuery('');
                      }}
                      className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-num text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                          {hit.code} · {hit.moduleLabel}
                        </div>
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {hit.title}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {state && !roleHomeOpen && (
              <button
                type="button"
                title={ERP_QUICK_CREATE_LABEL[effectiveActive]}
                onClick={() => setQuickCreateOpen(true)}
                className="inline-flex h-7 max-w-[148px] items-center gap-1 rounded-md bg-blue-600 px-2 text-[11px] font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{ERP_QUICK_CREATE_LABEL[effectiveActive]}</span>
              </button>
            )}

            {/* Inline Per-Module Settings + Excel/PDF Export (Eliminates old 4th stacked bar!) */}
            {state && !roleHomeOpen && (
              <ErpModuleSettingsAndReportBar
                compact
                moduleId={effectiveActive}
                moduleLabel={activeDef.label}
                state={state}
                rbac={effectiveRbac}
                onStateUpdated={mergeErpState}
                onOpenMasterSetup={(tab) => {
                  setSetupInitialTab(tab || 'variables');
                  handleOpenErpModule('system_setup');
                }}
              />
            )}

            {/* Single Flat Utility Icon Cluster */}
            <div className="flex items-center rounded-md border border-slate-200 bg-slate-50/70 p-0.5 dark:border-slate-700 dark:bg-slate-950/60 shrink-0">
              <button
                type="button"
                onClick={() => setCustomerFlowHubOpen(true)}
                title="Trung tâm Tương tác Khách hàng, Zalo/Email & Đối soát VietQR"
                aria-label="Khách hàng và VietQR"
                className="inline-flex h-6 w-6 items-center justify-center rounded text-emerald-600 hover:bg-white transition-colors cursor-pointer dark:text-emerald-400 dark:hover:bg-slate-800"
              >
                <QrCode className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setTvWarRoomOpen(true)}
                title="Mở Màn hình TV War Room Toàn Màn Hình 16:9"
                aria-label="TV War Room"
                className="inline-flex h-6 w-6 items-center justify-center rounded text-amber-600 hover:bg-white transition-colors cursor-pointer dark:text-amber-400 dark:hover:bg-slate-800"
              >
                <Tv className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAlerts((v) => !v);
                  setShowActivityLog(false);
                }}
                title={`Cảnh báo thông minh (${smartAlerts.length})`}
                aria-label="Cảnh báo thông minh"
                className={`relative inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  showAlerts
                    ? 'bg-rose-600 text-white'
                    : smartAlerts.length > 0
                      ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
                      : 'text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                {smartAlerts.length > 0 && (
                  <span className="font-mono-num text-[10px] font-bold tabular-nums">
                    {smartAlerts.length}
                  </span>
                )}
              </button>

              {state && (
                <button
                  type="button"
                  onClick={() => setDriveBackupOpen(true)}
                  title="Sao lưu dữ liệu ERP lên Google Drive"
                  aria-label="Sao lưu Google Drive"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-white hover:text-sky-600 transition-colors cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowActivityLog((v) => !v);
                  setShowAlerts(false);
                }}
                title={`Nhật ký hoạt động (${activityLogs.length})`}
                aria-label="Nhật ký hoạt động"
                className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer ${
                  showActivityLog
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-500 hover:bg-white hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-300'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => loadState(false)}
                disabled={loading}
                title="Làm mới dữ liệu ERP"
                aria-label="Làm mới dữ liệu ERP"
                className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-white hover:text-emerald-600 transition-colors cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>

              {!roleHomeOpen && (
                <button
                  type="button"
                  onClick={() => togglePinModule(effectiveActive)}
                  title={pinnedModules.includes(effectiveActive) ? 'Bỏ ghim phân hệ này khỏi Thanh Nhanh' : 'Ghim phân hệ này vào Thanh Nhanh'}
                  aria-label="Ghim phân hệ"
                  className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer ${
                    pinnedModules.includes(effectiveActive)
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      : 'text-slate-500 hover:bg-white hover:text-amber-600 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {pinnedModules.includes(effectiveActive) ? (
                    <PinOff className="h-3.5 w-3.5" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setFocusFullscreen((v) => !v)}
                title={focusFullscreen ? 'Thoát chế độ Tập trung toàn màn hình' : 'Chế độ Tập trung Toàn màn hình (Ẩn khung ngoài)'}
                aria-label={focusFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer ${
                  focusFullscreen
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-500 hover:bg-white hover:text-[#00552B] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-emerald-400'
                }`}
              >
                {focusFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>

              {!roleHomeOpen && (
                <button
                  type="button"
                  onClick={toggleSubRibbonHidden}
                  title={subRibbonHidden ? 'Mở thanh chuyển phân hệ' : 'Thu gọn thanh phân hệ (Tối đa diện tích làm việc)'}
                  aria-label={subRibbonHidden ? 'Mở thanh chuyển phân hệ' : 'Thu gọn thanh phân hệ'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  {subRibbonHidden ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Role Workspace Mode + Pinned Quick Dock */}
        {!subRibbonHidden && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-2 py-1 text-[11px] dark:border-slate-800/80 dark:bg-slate-900/80">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pr-1 whitespace-nowrap">
                Vai trò:
              </span>
              {COMPACT_ROLE_WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setRoleWorkspaceMode(ws.id);
                    if (ws.modules !== 'all' && !ws.modules.includes(effectiveActive)) {
                      setRoleHomeOpen(false);
                      handleOpenErpModule(ws.modules[0]);
                    }
                  }}
                  className={`px-2 py-0.5 rounded font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    roleWorkspaceMode === ws.id
                      ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pr-0.5 whitespace-nowrap">
                {roleWorkspaceMode === 'all' ? 'Đã ghim:' : 'Lối tắt vai trò:'}
              </span>
              {(roleWorkspaceMode === 'all'
                ? pinnedModules
                : (COMPACT_ROLE_WORKSPACES.find((w) => w.id === roleWorkspaceMode)?.modules as ErpSubModuleId[]) || pinnedModules
              )
                .map((id) => visibleModuleById.get(id))
                .filter((m): m is ErpModuleTabDef => Boolean(m))
                .map((mod) => {
                  const active = !roleHomeOpen && effectiveActive === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        setRoleHomeOpen(false);
                        handleOpenErpModule(mod.id);
                      }}
                      className={`px-2 py-0.5 rounded font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-100 text-amber-900 font-semibold dark:bg-amber-950 dark:text-amber-200'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {mod.shortLabel}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Row 2: Ultra-Slim Contextual Ribbon (Groups + Clean Sibling Tabs + Interlink Popover) */}
        {!roleHomeOpen && !subRibbonHidden && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-2 py-1 rounded-b-lg dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
              {/* Compact Domain Group Switcher */}
              <div className="flex items-center gap-0.5 rounded bg-slate-200/60 p-0.5 dark:bg-slate-800/80 shrink-0">
                {ERP_GROUPS.map((grp) => {
                  const targetId = firstModuleByGroup.get(grp.key);
                  if (!targetId) return null;
                  const isCurrentGroup = activeGroupDef.key === grp.key;
                  return (
                    <button
                      key={grp.key}
                      type="button"
                      onClick={() => {
                        if (!isCurrentGroup) handleOpenErpModule(targetId);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isCurrentGroup
                          ? 'bg-white text-slate-900 font-semibold shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {grp.shortLabel}
                    </button>
                  );
                })}
              </div>

              <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" aria-hidden="true" />

              {/* Clean Typographic Sibling Module Tabs (No rainbow icon noise) */}
              <div className="flex items-center gap-0.5 min-w-0">
                {siblingModules.map((mod) => {
                  const active = mod.id === effectiveActive;
                  const count = pendingCounts[mod.id] || 0;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => handleOpenErpModule(mod.id)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white font-semibold dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <span>{mod.shortLabel}</span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[10px] font-bold tabular-nums ${
                            active ? 'text-amber-300 dark:text-amber-700' : 'text-amber-600 dark:text-amber-400'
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

            {/* Right: Compact Workflow Interlink & Recent Popover (Replaces old 3rd bar!) */}
            {(activeWorkflowSteps.length > 0 || recentModuleItems.length > 0 || nonZeroQueue.length > 0) && (
              <div className="relative shrink-0" ref={interlinkPopoverRef}>
                <button
                  type="button"
                  onClick={() => setInterlinkPopoverOpen((v) => !v)}
                  title="Luồng liên kết nghiệp vụ, phân hệ vừa mở & hàng chờ xử lý"
                  className={`inline-flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    interlinkPopoverOpen
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Compass className="h-3 w-3 text-indigo-500 shrink-0" />
                  <span>Liên kết</span>
                  {nonZeroQueue.length > 0 && (
                    <span className="font-mono-num text-[10px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      · {nonZeroQueue.reduce((s, q) => s + q.count, 0)}
                    </span>
                  )}
                  <ChevronDown className={`h-3 w-3 opacity-60 transition-transform ${interlinkPopoverOpen ? 'rotate-180' : ''}`} />
                </button>

                {interlinkPopoverOpen && (
                  <div className="absolute right-0 top-7.5 z-40 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 space-y-2.5 text-xs">
                    {activeWorkflowSteps.length > 0 && (
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <Link2 className="h-3 w-3 text-indigo-500" />
                          <span>Luồng nghiệp vụ liên kết</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {activeWorkflowSteps.map((step) => {
                            const isAct = step.moduleId === effectiveActive;
                            const cnt = pendingCounts[step.moduleId] || 0;
                            return (
                              <button
                                key={step.moduleId}
                                type="button"
                                onClick={() => {
                                  handleOpenErpModule(step.moduleId);
                                  setInterlinkPopoverOpen(false);
                                }}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                                  isAct
                                    ? 'bg-slate-900 text-white font-semibold dark:bg-slate-100 dark:text-slate-900'
                                    : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-indigo-950/60'
                                }`}
                              >
                                <span>{step.label}</span>
                                {cnt > 0 && (
                                  <span className="font-mono-num text-[10px] font-bold text-amber-500 tabular-nums">
                                    {cnt}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {nonZeroQueue.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Việc cần xử lý ngay
                        </div>
                        <div className="space-y-1">
                          {nonZeroQueue.slice(0, 5).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                handleOpenErpModule(item.id);
                                setInterlinkPopoverOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <span>{item.label}</span>
                              <span className={`font-mono-num font-bold tabular-nums ${item.tone}`}>
                                {item.count}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {recentModuleItems.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <History className="h-3 w-3" />
                          <span>Vừa mở gần đây</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {recentModuleItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                handleOpenErpModule(item.id);
                                setInterlinkPopoverOpen(false);
                              }}
                              className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              {item.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* MOBILE REFINED NATIVE APP BAR + BOTTOM SHEET PICKER                   */}
      {/* ===================================================================== */}
      <div className="md:hidden space-y-2.5">
        {/* Mobile Top Utility Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAppLauncher}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/90 px-3 text-xs font-semibold text-indigo-700 active:scale-[0.98] transition-transform dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Grid2x2 className="h-4 w-4" />
              <span>Kho ERP</span>
            </button>
            <button
              type="button"
              onClick={() => setRoleHomeOpen((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold active:scale-[0.98] transition-transform ${
                roleHomeOpen
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Home className="h-4 w-4" />
              <span>Vai trò</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {state && (
              <button
                type="button"
                onClick={() => setQuickCreateOpen(true)}
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white active:scale-[0.98] transition-transform dark:bg-blue-500"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo mới</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              aria-label="Tìm chứng từ ERP"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                showMobileSearch
                  ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500'
                  : 'border-sky-200/90 bg-sky-50/75 text-sky-700 dark:border-sky-900 dark:bg-sky-950/45 dark:text-sky-300'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAlerts((v) => !v);
                setShowActivityLog(false);
              }}
              aria-label="Trung tâm Cảnh báo"
              className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                showAlerts
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : smartAlerts.some((a) => a.severity === 'critical')
                    ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Bell className="h-4 w-4" />
              <span className="font-mono-num text-[11px] font-semibold tabular-nums">
                {smartAlerts.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowActivityLog((v) => !v);
                setShowAlerts(false);
              }}
              aria-label="Nhật ký hoạt động"
              className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                showActivityLog
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Activity className="h-4 w-4" />
              <span className="font-mono-num text-[11px] tabular-nums">{activityLogs.length}</span>
            </button>
            {state && (
              <button
                type="button"
                onClick={() => setDriveBackupOpen(true)}
                aria-label="Sao lưu Google Drive"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-sky-50/75 text-sky-700 dark:border-sky-900 dark:bg-sky-950/45 dark:text-sky-300"
              >
                <HardDrive className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => loadState(false)}
              disabled={loading}
              aria-label="Làm mới dữ liệu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Expandable Mobile Global Search */}
        {showMobileSearch && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Tìm mã phiếu duyệt, lệnh SX, bút toán..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {globalQuery && (
              <button
                type="button"
                onClick={() => setGlobalQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {searchResults.length > 0 && (
              <div className="mt-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {searchResults.map((hit) => (
                  <button
                    key={hit.key}
                    type="button"
                    onClick={() => {
                      if (hit.detail) {
                        handleOpenDetailGuarded(hit.detail);
                      } else {
                        handleOpenErpModule(hit.moduleId);
                      }
                      setGlobalQuery('');
                      setShowMobileSearch(false);
                    }}
                    className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-num text-[11px] font-semibold text-slate-500">
                        {hit.code} · {hit.moduleLabel}
                      </div>
                      <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Single-Row Native Mobile Module Selector & Queue Strip (only shown inside a module, hidden on Odoo Home Grid) */}
        {!roleHomeOpen && (
          <>
            <MobileModulePicker
              activeId={effectiveActive}
              activeLabel={activeDef.label}
              activeGroupLabel={`ERP NEXO · ${activeGroupDef.shortLabel}`}
              activeIcon={ActiveIcon}
              groups={pickerGroups}
              onSelect={handleOpenErpModule}
              title="Chuyển phân hệ ERP NEXO"
              triggerHint="Phân hệ"
            />

            {state && actionQueue.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {actionQueue.map((item) => {
                  const isCurrent = effectiveActive === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenErpModule(item.id)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                        isCurrent
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-200/80 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono-num font-bold tabular-nums ${
                          isCurrent ? 'text-amber-300 dark:text-amber-700' : item.tone
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Internal ERP Navigation Bar (Mobile ONLY — on desktop it is merged into the unified 2-row command dock) */}
      {!roleHomeOpen && (
        <div className="md:hidden">
          <ErpInternalNavStrip
            activeModule={activeDef}
            activeGroup={activeGroupDef}
            groups={ERP_GROUPS}
            visibleModules={visibleModules}
            pendingCounts={pendingCounts}
            recentModules={recentModules}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onSelectModule={handleOpenErpModule}
            onOpenLauncher={onOpenAppLauncher}
            onNavigateWorkspace={onNavigateWorkspaceTab}
            onOpenMobileInterlinks={() => setInterlinkSheetOpen(true)}
          />
        </div>
      )}

      {/* Collapsible Smart Automated Action Center */}
      {showAlerts && state && (() => {
        const filteredAlerts =
          alertCategoryFilter === 'all'
            ? smartAlerts
            : smartAlerts.filter((a) => a.group === alertCategoryFilter);
        const countsByGroup = {
          all: smartAlerts.length,
          warehouse: smartAlerts.filter((a) => a.group === 'warehouse').length,
          debt: smartAlerts.filter((a) => a.group === 'debt').length,
          approval: smartAlerts.filter((a) => a.group === 'approval').length,
          order: smartAlerts.filter((a) => a.group === 'order').length,
        };
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Trung tâm Tác vụ & Cảnh báo ERP ({smartAlerts.length} mục cần xử lý)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={alertsBusy || smartAlerts.length === 0}
                  onClick={handleAutoScheduleAlerts}
                  className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {alertsBusy ? 'Đang tạo lịch...' : 'Tạo lịch nhắc việc tự động'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAlerts(false)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Thu gọn
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'warehouse', label: 'Kho & HSD' },
                  { id: 'debt', label: 'Công nợ 131/331' },
                  { id: 'approval', label: 'Phê duyệt' },
                  { id: 'order', label: 'Đơn hàng' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAlertCategoryFilter(tab.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    alertCategoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono-num text-[10px] opacity-80">
                    ({countsByGroup[tab.id]})
                  </span>
                </button>
              ))}
            </div>

            {alertsNotice && (
              <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                {alertsNotice}
              </div>
            )}

            <div className="mt-2.5 max-h-72 divide-y divide-slate-200 overflow-y-auto text-xs dark:divide-slate-800">
              {filteredAlerts.length === 0 ? (
                <div className="py-5 text-center text-slate-400">
                  Không có cảnh báo hay tác vụ tồn đọng nào trong nhóm này.
                </div>
              ) : (
                filteredAlerts.slice(0, 35).map((al) => (
                  <div
                    key={al.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            al.severity === 'critical'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          [{al.category}]
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {al.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{al.detail}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (al.target) {
                          handleOpenDetailGuarded(al.target);
                        } else {
                          handleOpenErpModule(al.moduleId);
                        }
                        setShowAlerts(false);
                      }}
                      className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {al.target ? 'Mở phiếu →' : 'Kiểm tra →'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })()}

      {/* Collapsible Cross-Module Activity Chatter */}
      {showActivityLog && state && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Nhật ký Hoạt động Liên phân hệ ERP (Mới nhất)
            </div>
            <button
              type="button"
              onClick={() => setShowActivityLog(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
          <div className="mt-2.5 max-h-52 divide-y divide-slate-200 overflow-y-auto text-xs dark:divide-slate-800">
            {activityLogs.length === 0 ? (
              <div className="py-4 text-center text-slate-400">Chưa có hoạt động nào.</div>
            ) : (
              activityLogs.slice(0, 20).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        openErpRecordDirect({
                          code: log.recordCode,
                          fallbackModule: log.module,
                        })
                      }
                      className="font-mono-num font-semibold text-indigo-700 underline decoration-indigo-300 hover:text-indigo-900 dark:text-indigo-400 cursor-pointer"
                    >
                      {log.recordCode}
                    </button>
                    <span className="ml-1.5 font-medium text-slate-700 dark:text-slate-300">
                      {log.actorName}:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-400">{log.summary}</span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {new Date(log.createdAt).toLocaleString('vi-VN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Active ERP Module Workspace */}
      {loading && !state ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Đang tải dữ liệu Trung tâm ERP...
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadState(false)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer dark:bg-rose-600 dark:hover:bg-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử kết nối lại
          </button>
        </div>
      ) : state ? (
        <>
          {(effectiveRbac.isDemoImpersonating || state.rbacCostMasked) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-100">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="font-semibold">
                  {effectiveRbac.isDemoImpersonating
                    ? `Đang giả lập vai trò: ${effectiveRbac.roleName}`
                    : `Phân quyền đang áp dụng: ${effectiveRbac.roleName}`}
                </span>
                <span className="text-indigo-700/80 dark:text-indigo-300/80">·</span>
                <span className="text-[11px] text-indigo-800 dark:text-indigo-200">
                  {state.rbacCostMasked || !effectiveRbac.canViewCostAndMargin
                    ? 'Giá vốn & Biên lợi nhuận đang được ẩn bởi máy chủ'
                    : 'Được phép xem Giá vốn & Biên lợi nhuận'}
                </span>
              </div>
              {isManager && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={getActiveDemoRoleId() || ''}
                    onChange={(e) => setActiveDemoRoleId(e.target.value || null)}
                    className="h-7 rounded border border-indigo-200 bg-white px-2 text-[11px] font-medium text-slate-800 dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Về tài khoản Quản trị gốc (Admin)</option>
                    {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                      <option key={acc.roleId} value={acc.roleId}>
                        {acc.employeeCode} — {acc.titleVi} ({acc.departmentName})
                      </option>
                    ))}
                  </select>
                  {effectiveRbac.isDemoImpersonating && (
                    <button
                      type="button"
                      onClick={() => setActiveDemoRoleId(null)}
                      className="h-7 rounded bg-indigo-600 px-2.5 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                    >
                      Thoát Demo
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {effectiveActive !== 'discuss' &&
            globalMeetInvites.filter((inv) => !dismissedGlobalInviteIds.includes(inv.id)).length > 0 && (
              <div className="mb-3 space-y-2">
                {globalMeetInvites
                  .filter((inv) => !dismissedGlobalInviteIds.includes(inv.id))
                  .slice(0, 2)
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C6A667]/60 bg-[#003D25] px-3.5 py-2 text-xs text-white shadow-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Bell className="h-4 w-4 shrink-0 text-[#C6A667]" />
                        <span className="truncate">
                          <strong className="text-[#C6A667]">{inv.fromName}</strong> gọi họp @{inv.targetText}:{' '}
                          {inv.note} <span className="opacity-80">({inv.roomName})</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPendingGlobalJoinRoomId(inv.roomId);
                            setDismissedGlobalInviteIds((prev) => [...prev, inv.id]);
                            handleOpenErpModule('discuss');
                          }}
                          className="rounded-md bg-[#C6A667] px-2.5 py-1 text-[11px] font-bold text-[#111111] hover:bg-[#d4b67a]"
                        >
                          Vào họp ngay
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissedGlobalInviteIds((prev) => [...prev, inv.id])}
                          className="rounded p-1 text-white/75 hover:bg-white/10"
                          aria-label="Ẩn thông báo họp"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

          {linkPermissionNotice && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="font-medium">{linkPermissionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setLinkPermissionNotice(null)}
                className="shrink-0 rounded p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {roleHomeOpen ? (
            <ErpRoleHomeDashboard
              rbac={effectiveRbac}
              state={state}
              allModuleIds={allEnabledModuleIds}
              canSwitchRole={isManager}
              onOpenModule={handleOpenErpModule}
              onOpenAppLauncher={onOpenAppLauncher}
            />
          ) : (
            <>
          {/* Mobile-only Settings & Report Bar (Desktop version is embedded directly into Row 1 of Command Dock) */}
          <div className="md:hidden">
            <ErpModuleSettingsAndReportBar
              moduleId={effectiveActive}
              moduleLabel={activeDef.label}
              state={state}
              rbac={effectiveRbac}
              onStateUpdated={mergeErpState}
              onOpenMasterSetup={(tab) => {
                setSetupInitialTab(tab || 'variables');
                handleOpenErpModule('system_setup');
              }}
            />
          </div>

          {effectiveActive !== 'system_setup' && effectiveActive !== 'reports_hub' && (
            <ErpModuleDashboard
              activeSubModule={effectiveActive}
              moduleTitle={activeDef.label}
              state={state}
              onNavigateModule={handleOpenErpModule}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          <ErpModuleErrorBoundary
            resetKey={effectiveActive}
            moduleLabel={activeDef.shortLabel}
            onBackHome={() => setRoleHomeOpen(true)}
          >
          <Suspense
            fallback={
              <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Đang tải phân hệ {activeDef.label}...
              </div>
            }
          >
          {effectiveActive === 'system_setup' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSetupSubView('master')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    setupSubView === 'master'
                      ? 'bg-[#003D25] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  Thiết lập ERP & Biến số
                </button>
                <button
                  type="button"
                  onClick={() => setSetupSubView('production_gates')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    setupSubView === 'production_gates'
                      ? 'bg-[#003D25] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  Cấu hình Production & 14 Cổng kích hoạt
                </button>
              </div>
              {setupSubView === 'production_gates' ? (
                <ErpProductionConfigCenterPanel />
              ) : (
                <ErpMasterSetupPanel
                  state={state}
                  isManager={effectiveIsManager}
                  rbac={effectiveRbac}
                  onStateUpdated={mergeErpState}
                  initialTab={setupInitialTab}
                  onOpenModule={handleOpenErpModule}
                />
              )}
            </div>
          )}

          {effectiveActive === 'sales_fmcg' && (
            <ErpSalesFmcgPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'warehouse_wms' && (
            <ErpWarehouseWmsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'cash_treasury' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashSubView('treasury')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    cashSubView === 'treasury'
                      ? 'bg-[#003D25] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  Két tiền mặt & Thu chi
                </button>
                <button
                  type="button"
                  onClick={() => setCashSubView('payment_center')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    cashSubView === 'payment_center'
                      ? 'bg-[#003D25] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  Payment Operating Center (payOS VietQR)
                </button>
              </div>
              {cashSubView === 'payment_center' ? (
                <ErpPaymentOperatingCenterPanel isManager={effectiveIsManager} />
              ) : (
                <ErpCashTreasuryPanel
                  state={state}
                  onStateChange={mergeErpState}
                  onNavigateModule={handleOpenErpModule}
                  isManager={effectiveIsManager}
                  currentUserName={currentUserName}
                  onOpenDetail={handleOpenDetailGuarded}
                />
              )}
            </div>
          )}

          {effectiveActive === 'chain_ops' && (
            <ErpChainOpsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'retail_loyalty' && (
            <ErpRetailLoyaltyPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'chain_finance' && (
            <ErpChainFinancePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'store_ops' && (
            <ErpStoreOpsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'omnichannel_tax' && (
            <ErpOmnichannelTaxPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'executive_pro' && (
            <ErpExecutiveProSuitePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              initialTab={proSuiteTab}
            />
          )}

          {effectiveActive === 'reports_hub' && (
            <ErpUnifiedReportsHubPanel
              state={state}
              onNavigateModule={handleOpenErpModule}
              onOpenDetail={handleOpenDetailGuarded}
              onRefreshState={() => {
                void loadState(true);
              }}
            />
          )}

          {effectiveActive === 'roastery_pro_ops' && (
            <ErpRoasteryAndTreasuryProPanel
              state={state}
              onStateChange={(updater) => mergeErpState(updater(state))}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'dms_franchise' && (
            <ErpDmsFranchisePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'power_governance' && (
            <ErpPowerGovernancePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'enterprise_suite' && (
            <ErpEnterpriseSuitePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'nexo_tier1_suite' && <ErpNexoTier1SuitePanel />}

          {effectiveActive === 'nexo_frontier_suite' && <ErpNexoFrontierSuitePanel />}

          {effectiveActive === 'nexo_apex_suite' && <ErpNexoApexSuitePanel />}

          {effectiveActive === 'nexo_horizon_suite' && (
            <ErpNexoHorizonSuitePanel onPreviewInvestorRoom={onOpenInvestorRoomPreview} />
          )}

          {(effectiveActive === 'mrp_qc' ||
            effectiveActive === 'accounting_gl' ||
            effectiveActive === 'procurement_rfq') && (
            <ErpCoreModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'hrm_suite' && (
            <ErpHrmManagementPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              currentUserName={currentUserName}
            />
          )}

          {(effectiveActive === 'marketing_campaigns' ||
            effectiveActive === 'marketing_trade_promo' ||
            effectiveActive === 'marketing_content_social' ||
            effectiveActive === 'marketing_crm_leads') && (
            <ErpMarketingSuitePanel
              mode={effectiveActive}
              state={state}
              currentUserName={currentUserName}
              onStateUpdated={mergeErpState}
            />
          )}

          {effectiveActive === 'timesheet_budget' && (
            <div className="mb-4">
              <ErpQrGpsAttendancePanel
                state={state}
                isManager={effectiveIsManager}
                canEditConfig={effectiveRbac.canEditSystemConfig}
                canDeleteConfig={effectiveRbac.canDeleteSystemConfig}
                currentUserName={currentUserName}
                onStateUpdated={mergeErpState}
              />
            </div>
          )}

          {(effectiveActive === 'pos_restaurant' ||
            effectiveActive === 'rental' ||
            effectiveActive === 'fleet' ||
            effectiveActive === 'timesheet_budget') && (
            <ErpIndustryModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
            />
          )}

          {(effectiveActive === 'discuss' ||
            effectiveActive === 'knowledge_lms' ||
            effectiveActive === 'events_surveys') && (
            <div className="space-y-3">
              {effectiveActive === 'discuss' && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDiscussSubView('collab')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      discussSubView === 'collab'
                        ? 'bg-[#003D25] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    Trao đổi nội bộ & Họp
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscussSubView('mail_center')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      discussSubView === 'mail_center'
                        ? 'bg-[#003D25] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    ROAR Mail Center (Resend)
                  </button>
                </div>
              )}
              {effectiveActive === 'discuss' && discussSubView === 'mail_center' ? (
                <ErpMailCenterPanel />
              ) : (
                <ErpCollabModulesPanel
                  activeSubModule={effectiveActive}
                  state={state}
                  onStateChange={mergeErpState}
                  onRefreshState={handleRefreshStateSilent}
                  isManager={isManager}
                  currentUserName={currentUserName}
                  autoJoinMeetRoomId={pendingGlobalJoinRoomId || autoJoinMeetRoomId}
                  onClearAutoJoinMeet={() => {
                    setPendingGlobalJoinRoomId(null);
                    onClearAutoJoinMeet?.();
                  }}
                />
              )}
            </div>
          )}

          {(effectiveActive === 'approvals' || effectiveActive === 'esign') && (
            <ErpGovernanceModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
              currentUserName={currentUserName}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {(effectiveActive === 'maintenance' || effectiveActive === 'planning_referrals') && (
            <ErpOpsExtendedPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {(effectiveActive === 'docs_sheets_esg' || effectiveActive === 'studio') && (
            <ErpDigitalModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={effectiveIsManager}
            />
          )}
          </Suspense>
          </ErpModuleErrorBoundary>

          {/* Contextual Cross-Module ERP & Workspace Interlink Footer */}
          <ErpInterlinkFooterPanel
            activeModule={activeDef}
            visibleModules={visibleModules}
            pendingCounts={pendingCounts}
            onSelectModule={handleOpenErpModule}
            onNavigateWorkspace={onNavigateWorkspaceTab}
          />
            </>
          )}

          <Suspense fallback={null}>
            {quickCreateOpen && (
              <ErpQuickCreateModal
                open={quickCreateOpen}
                onClose={() => setQuickCreateOpen(false)}
                activeSubModule={effectiveActive}
                state={state}
                onStateChange={mergeErpState}
                isManager={isManager}
                currentUserName={currentUserName}
              />
            )}

            {detailTarget && (
              <ErpRecordDetailDrawer
                target={detailTarget}
                onClose={() => setDetailTarget(null)}
                onSelectTarget={handleOpenDetailGuarded}
                state={state}
                onStateChange={mergeErpState}
                onNavigateModule={(sub) => {
                  if (handleOpenErpModule(sub)) {
                    setDetailTarget(null);
                  }
                }}
                isManager={isManager}
                currentUserName={currentUserName}
              />
            )}

            {driveBackupOpen && (
              <ErpDriveBackupModal
                open={driveBackupOpen}
                onClose={() => setDriveBackupOpen(false)}
                state={state}
                actorName={currentUserName}
              />
            )}

            <ErpEmployeeProfileModal
              profiles={state.employeeProfiles || []}
              state={state}
              onNavigateModule={handleOpenErpModule}
            />
          </Suspense>
        </>
      ) : null}

      <Suspense fallback={null}>
        {commandOpen && (
          <ErpCommandPaletteModal
            open={commandOpen}
            onClose={() => setCommandOpen(false)}
            state={state}
            modules={commandModules.map((m) => ({
              id: m.id,
              label: m.label,
              desc: m.subtitle,
            }))}
            onNavigateModule={(id) => {
              setRoleHomeOpen(false);
              handleOpenErpModule(id);
            }}
            onOpenExecutivePro={(tab) => {
              setProSuiteTab(tab);
              setRoleHomeOpen(false);
              handleOpenErpModule('executive_pro');
            }}
            onOpenTvWarRoom={() => setTvWarRoomOpen(true)}
            onSwitchRole={(roleId) => setActiveDemoRoleId(roleId)}
            onOpenQuickCreate={() => setQuickCreateOpen(true)}
            onOpenMeetRoom={(roomId) => {
              setRoleHomeOpen(false);
              setPendingGlobalJoinRoomId(roomId);
              handleOpenErpModule('discuss');
            }}
            onOpenDriveBackup={() => setDriveBackupOpen(true)}
            onOpenCustomerFlowHub={() => setCustomerFlowHubOpen(true)}
          />
        )}

        {customerFlowHubOpen && (
          <ErpCustomerFlowHubModal
            open={customerFlowHubOpen}
            onClose={() => setCustomerFlowHubOpen(false)}
            isManager={effectiveIsManager}
            onRefreshErpState={handleRefreshStateSilent}
          />
        )}

        {tvWarRoomOpen && (
          <ErpTvWarRoomOverlay
            open={tvWarRoomOpen}
            onClose={() => setTvWarRoomOpen(false)}
            state={state}
            onRefreshState={() => loadState(false)}
          />
        )}
      </Suspense>

      <ErpMobileInterlinkSheet
        open={isInterlinkSheetOpen}
        onClose={() => setInterlinkSheetOpen(false)}
        activeModule={activeDef}
        groups={ERP_GROUPS}
        visibleModules={visibleModules}
        pendingCounts={pendingCounts}
        recentModules={recentModules}
        onSelectModule={handleOpenErpModule}
        onNavigateWorkspace={onNavigateWorkspaceTab}
      />
    </div>
  );
};

export default ErpSuiteWorkspaceView;
