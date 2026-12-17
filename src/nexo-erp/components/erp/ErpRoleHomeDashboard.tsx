import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Folder,
  FolderOpen,
  Grid3x3,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Megaphone,
  Network,
  Search,
  ShieldCheck,
  Sliders,
  Store,
  TrendingUp,
  UserCircle2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import {
  COMPANY_DEMO_ACCOUNTS,
  COMPANY_DEPARTMENTS,
  type CompanyDepartmentId,
} from '../../data/erpCompanyOrgMatrix';
import {
  ODOO_MODULE_SHOWCASE,
  buildRoleDashboardProfile,
  type OdooModuleShowcaseSpec,
  type ShowcasePreviewKind,
} from '../../data/erpRoleDashboardConfig';
import {
  UNIVERSAL_EMPLOYEE_MODULES,
  isModuleAllowedForRbac,
  isUniversalEmployeeModule,
  resolveEffectiveErpRbac,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
  type EffectiveErpRbac,
} from '../../utils/erpRbacContext';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

interface ErpRoleHomeDashboardProps {
  rbac: EffectiveErpRbac;
  state: ErpSuiteState | null;
  allModuleIds: ErpSubModuleId[];
  canSwitchRole: boolean;
  onOpenModule: (moduleId: ErpSubModuleId) => void;
  onOpenAppLauncher?: () => void;
}

const fmtVndCompact = (n: number): string => {
  if (!n || n <= 0) return 'Không duyệt tiền';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)} tỷ đ`;
  if (n >= 1_000_000) return `${Math.round(n / 1_000_000).toLocaleString('vi-VN')} tr đ`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
};

const KPI_TONE_CLASS: Record<string, string> = {
  default: 'text-slate-900 dark:text-white',
  indigo: 'text-indigo-700 dark:text-indigo-400',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  sky: 'text-sky-700 dark:text-sky-400',
};

// Clean Odoo-inspired ordering for the unified Home App Grid
const EXECUTIVE_PRIORITY_MODULE_ORDER: ErpSubModuleId[] = [
  'reports_hub',
  'hrm_suite',
  'roastery_pro_ops',
  'sales_fmcg',
  'pos_restaurant',
  'retail_loyalty',
  'warehouse_wms',
  'mrp_qc',
  'procurement_rfq',
  'accounting_gl',
  'cash_treasury',
  'chain_finance',
  'omnichannel_tax',
  'dms_franchise',
  'chain_ops',
  'store_ops',
  'marketing_crm_leads',
  'marketing_campaigns',
  'marketing_trade_promo',
  'marketing_content_social',
  'timesheet_budget',
  'approvals',
  'esign',
  'discuss',
  'docs_sheets_esg',
  'knowledge_lms',
  'rental',
  'maintenance',
  'planning_referrals',
  'fleet',
  'events_surveys',
  'executive_pro',
  'enterprise_suite',
  'power_governance',
  'nexo_tier1_suite',
  'nexo_frontier_suite',
  'nexo_apex_suite',
  'nexo_horizon_suite',
  'studio',
  'system_setup',
];

const ODOO_ICON_COLOR_BY_MODULE: Partial<Record<ErpSubModuleId, string>> = {
  reports_hub: 'text-[#00552B] dark:text-emerald-400',
  discuss: 'text-orange-500 dark:text-orange-400',
  docs_sheets_esg: 'text-sky-600 dark:text-sky-400',
  knowledge_lms: 'text-teal-600 dark:text-teal-400',
  marketing_crm_leads: 'text-cyan-600 dark:text-cyan-400',
  sales_fmcg: 'text-amber-600 dark:text-amber-400',
  rental: 'text-violet-600 dark:text-violet-400',
  retail_loyalty: 'text-rose-500 dark:text-rose-400',
  pos_restaurant: 'text-orange-600 dark:text-orange-400',
  chain_ops: 'text-amber-600 dark:text-amber-400',
  accounting_gl: 'text-emerald-600 dark:text-emerald-400',
  cash_treasury: 'text-teal-600 dark:text-teal-400',
  chain_finance: 'text-indigo-600 dark:text-indigo-400',
  omnichannel_tax: 'text-sky-600 dark:text-sky-400',
  dms_franchise: 'text-blue-600 dark:text-blue-400',
  procurement_rfq: 'text-violet-600 dark:text-violet-400',
  warehouse_wms: 'text-amber-600 dark:text-amber-400',
  mrp_qc: 'text-emerald-600 dark:text-emerald-400',
  store_ops: 'text-rose-600 dark:text-rose-400',
  maintenance: 'text-blue-600 dark:text-blue-400',
  hrm_suite: 'text-pink-600 dark:text-pink-400',
  timesheet_budget: 'text-indigo-600 dark:text-indigo-400',
  planning_referrals: 'text-teal-600 dark:text-teal-400',
  fleet: 'text-rose-600 dark:text-rose-400',
  approvals: 'text-emerald-600 dark:text-emerald-400',
  esign: 'text-sky-600 dark:text-sky-400',
  marketing_campaigns: 'text-violet-600 dark:text-violet-400',
  marketing_trade_promo: 'text-orange-500 dark:text-orange-400',
  marketing_content_social: 'text-rose-500 dark:text-rose-400',
  events_surveys: 'text-amber-600 dark:text-amber-400',
  enterprise_suite: 'text-indigo-600 dark:text-indigo-400',
  nexo_frontier_suite: 'text-emerald-600 dark:text-emerald-400',
  nexo_apex_suite: 'text-sky-600 dark:text-sky-400',
  nexo_horizon_suite: 'text-amber-600 dark:text-amber-400',
  nexo_tier1_suite: 'text-violet-600 dark:text-violet-400',
  power_governance: 'text-blue-600 dark:text-blue-400',
  studio: 'text-fuchsia-600 dark:text-fuchsia-400',
  system_setup: 'text-amber-600 dark:text-amber-400',
};

const getInitials = (name: string): string => {
  const parts = (name || 'NV').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

const ERP_HOME_VIEW_STORAGE_KEY = 'roar_erp_home_view_mode';
type ErpHomeViewMode = 'icons' | 'folders' | 'showcase';

interface PositionDashboardMeta {
  shortLabel: string;
  positionLabel: string;
  title: string;
  tagline: string;
  icon: LucideIcon;
  iconTileClass: string;
  accentTextClass: string;
}

const DEPARTMENT_DASHBOARD_STYLE: Record<
  CompanyDepartmentId,
  {
    icon: LucideIcon;
    iconTileClass: string;
    accentTextClass: string;
    shortDept: string;
  }
> = {
  bod: {
    icon: LayoutDashboard,
    iconTileClass: 'bg-gradient-to-br from-[#00552B] to-emerald-700 text-white',
    accentTextClass: 'text-[#00552B] dark:text-[#C6A667]',
    shortDept: 'Điều hành',
  },
  finance_audit: {
    icon: BarChart3,
    iconTileClass: 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    shortDept: 'Tài chính',
  },
  hr_legal: {
    icon: Users,
    iconTileClass: 'bg-gradient-to-br from-rose-600 to-pink-700 text-white',
    accentTextClass: 'text-rose-700 dark:text-rose-400',
    shortDept: 'Nhân sự',
  },
  sales: {
    icon: TrendingUp,
    iconTileClass: 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white',
    accentTextClass: 'text-blue-700 dark:text-blue-400',
    shortDept: 'Kinh doanh',
  },
  marketing_ecom: {
    icon: Megaphone,
    iconTileClass: 'bg-gradient-to-br from-fuchsia-600 to-purple-700 text-white',
    accentTextClass: 'text-fuchsia-700 dark:text-fuchsia-400',
    shortDept: 'Marketing',
  },
  supply_wms: {
    icon: Boxes,
    iconTileClass: 'bg-gradient-to-br from-amber-600 to-orange-700 text-white',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    shortDept: 'Kho vận',
  },
  retail_ops: {
    icon: Store,
    iconTileClass: 'bg-gradient-to-br from-orange-600 to-red-600 text-white',
    accentTextClass: 'text-orange-700 dark:text-orange-400',
    shortDept: 'Cửa hàng',
  },
  it_admin: {
    icon: Sliders,
    iconTileClass: 'bg-gradient-to-br from-slate-700 to-slate-900 text-white',
    accentTextClass: 'text-slate-700 dark:text-slate-300',
    shortDept: 'Hệ thống',
  },
};

const ROLE_DASHBOARD_SHORT_LABEL: Record<string, string> = {
  ceo: 'Dashboard CEO',
  bod_member: 'Dashboard BOD',
  cfo: 'Dashboard CFO',
  chief_accountant: 'Dashboard KTT',
  gl_accountant: 'Dashboard KTTH',
  tax_accountant: 'Dashboard Thuế',
  staff_accountant: 'Dashboard Công nợ',
  internal_control: 'Dashboard KSNB',
  hr_director: 'Dashboard HRD',
  cb_payroll: 'Dashboard C&B',
  hr_admin: 'Dashboard HCNS',
  legal_manager: 'Dashboard Pháp chế',
  sales_director: 'Dashboard CCO',
  rsm: 'Dashboard RSM',
  asm: 'Dashboard ASM',
  sales_supervisor: 'Dashboard GSBH',
  sales_executive: 'Dashboard Sales',
  salesman: 'Dashboard Bán hàng',
  sales_admin: 'Dashboard SalesAd',
  cmo: 'Dashboard CMO',
  branding_manager: 'Dashboard Brand',
  trade_manager: 'Dashboard Trade',
  marketing_exec: 'Dashboard MKT',
  ecom_lead: 'Dashboard E-Com',
  creator: 'Dashboard Creator',
  content_writer: 'Dashboard Content',
  supply_chain_director: 'Dashboard SCM',
  procurement_manager: 'Dashboard Thu mua',
  warehouse_keeper: 'Dashboard Thủ kho',
  warehouse_staff: 'Dashboard Kho',
  delivery_driver: 'Dashboard Giao nhận',
  store_manager: 'Dashboard Cửa hàng',
  pos_cashier: 'Dashboard POS',
  system_admin: 'Dashboard IT Admin',
  kam_mt: 'Dashboard KAM MT',
  nsm_gt: 'Dashboard NSM GT',
  horeca_manager: 'Dashboard HoReCa',
  franchise_dropship_lead: 'Dashboard Nhượng quyền',
  distributor_ops: 'Dashboard NPP/ĐL',
  merchandiser: 'Dashboard Trưng bày',
  demand_planner: 'Dashboard Kế hoạch',
  logistics_dispatcher: 'Dashboard Điều vận',
  qa_qc_manager: 'Dashboard QA/QC',
  roastery_supervisor: 'Dashboard Xưởng rang',
  cs_rma_specialist: 'Dashboard CSKH/RMA',
  sales_trade_analyst: 'Dashboard Phân tích',
};

const getPositionDashboardMeta = (rbac: EffectiveErpRbac): PositionDashboardMeta => {
  const deptId: CompanyDepartmentId = rbac.accountSpec?.departmentId || 'bod';
  const style = DEPARTMENT_DASHBOARD_STYLE[deptId] || DEPARTMENT_DASHBOARD_STYLE.bod;
  const shortLabel = ROLE_DASHBOARD_SHORT_LABEL[rbac.roleId] || `Dashboard ${style.shortDept}`;
  const positionLabel = rbac.accountSpec?.titleVi || rbac.roleName;
  return {
    shortLabel,
    positionLabel,
    title: `Dashboard — ${positionLabel}`,
    tagline: `Tổng quan KPI trực tiếp, tác vụ trọng tâm hôm nay và quyền hạn thực thi riêng cho vị trí ${positionLabel}.`,
    icon: style.icon,
    iconTileClass: style.iconTileClass,
    accentTextClass: style.accentTextClass,
  };
};

interface OdooFolderDefinition {
  id: string;
  name: string;
  subtitle: string;
  includesPositionDashboard?: boolean;
  isUniversal?: boolean;
  moduleIds: ErpSubModuleId[];
}

const ODOO_FOLDER_DEFINITIONS: OdooFolderDefinition[] = [
  {
    id: 'dashboard_executive',
    name: 'Dashboard & Điều hành',
    subtitle: 'Dashboard vị trí · Kiểm soát 360° · AI & Quản trị cấp cao',
    includesPositionDashboard: true,
    moduleIds: [
      'enterprise_suite',
      'power_governance',
      'nexo_tier1_suite',
      'nexo_frontier_suite',
      'nexo_apex_suite',
      'nexo_horizon_suite',
    ],
  },
  {
    id: 'sales_retail',
    name: 'Kinh doanh, Bán lẻ & DMS',
    subtitle: 'Bán hàng SO · Tuyến DMS · Loyalty POS · Đa kênh & VAT',
    moduleIds: ['sales_fmcg', 'dms_franchise', 'retail_loyalty', 'omnichannel_tax', 'rental'],
  },
  {
    id: 'marketing_growth',
    name: 'Marketing, Thương hiệu & Tăng trưởng',
    subtitle: 'Chiến dịch ROAS · Trade & POSM · Content & Social · Phễu Lead CRM',
    moduleIds: [
      'marketing_campaigns',
      'marketing_trade_promo',
      'marketing_content_social',
      'marketing_crm_leads',
      'events_surveys',
    ],
  },
  {
    id: 'supply_wms',
    name: 'Kho vận, Mua hàng & Sản xuất',
    subtitle: 'Mua hàng PO · Kho WMS · Sản xuất MRP · Đội xe · Bảo dưỡng',
    moduleIds: ['procurement_rfq', 'warehouse_wms', 'mrp_qc', 'fleet', 'maintenance'],
  },
  {
    id: 'finance_accounting',
    name: 'Tài chính, Kế toán & Ngân quỹ',
    subtitle: 'Két & COD · Kế toán GL · P&L Chuỗi',
    moduleIds: ['cash_treasury', 'accounting_gl', 'chain_finance'],
  },
  {
    id: 'fnb_store_ops',
    name: 'Chuỗi F&B & Vận hành Cửa hàng',
    subtitle: 'Chuỗi F&B · Kiểm kê SOP · POS F&B',
    moduleIds: ['chain_ops', 'store_ops', 'pos_restaurant'],
  },
  {
    id: 'system_studio',
    name: 'Khởi tạo Setup Gốc & Studio',
    subtitle: 'Setup sản phẩm, kho 4 cấp, quỹ 111/112, nhân sự, Logo & kết nối phân hệ',
    moduleIds: ['system_setup', 'studio'],
  },
  {
    id: 'universal_company',
    name: 'Tiện ích Chung Toàn Công ty',
    subtitle: '9 phân hệ mọi nhân sự đều có (Nghỉ phép, Thảo luận, Phê duyệt...)',
    isUniversal: true,
    moduleIds: [...UNIVERSAL_EMPLOYEE_MODULES],
  },
];

interface ResolvedOdooFolder {
  id: string;
  name: string;
  subtitle: string;
  includesPositionDashboard: boolean;
  isUniversal: boolean;
  modules: OdooModuleShowcaseSpec[];
}

/**
 * Clean, domain-grounded mini screen wireframe preview for each Odoo module card.
 * Helps employees visually recognize each screen before clicking in.
 */
const ScreenMiniShowcase: React.FC<{ kind: ShowcasePreviewKind }> = ({ kind }) => {
  switch (kind) {
    case 'executive_cockpit':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="grid grid-cols-3 gap-1.5">
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-7 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-10 rounded bg-indigo-500/85" />
            </div>
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-6 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-9 rounded bg-emerald-500/85" />
            </div>
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-8 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-7 rounded bg-amber-500/85" />
            </div>
          </div>
          <div className="flex items-end gap-1.5 pt-1 px-0.5">
            {[42, 58, 50, 74, 65, 88, 96, 80].map((h, i) => (
              <div
                key={i}
                style={{ height: `${Math.round(h * 0.34)}px` }}
                className={`flex-1 rounded-t-xs ${
                  i >= 5 ? 'bg-indigo-500/80 dark:bg-indigo-400/80' : 'bg-slate-300/90 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      );

    case 'sales_orders':
      return (
        <div className="grid h-24 w-full grid-cols-3 gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          {[
            { label: 'Báo giá', bar: 'bg-sky-500', cards: 2 },
            { label: 'Chốt SO', bar: 'bg-blue-600', cards: 3 },
            { label: 'Đã giao', bar: 'bg-emerald-500', cards: 2 },
          ].map((col) => (
            <div
              key={col.label}
              className="flex flex-col gap-1 rounded bg-white/90 p-1.5 border border-slate-200/60 dark:bg-slate-900 dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                  {col.label}
                </span>
                <span className={`h-1.5 w-3 rounded-xs ${col.bar}`} />
              </div>
              {Array.from({ length: col.cards }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-3 rounded-xs bg-slate-100 border border-slate-200/70 dark:bg-slate-800 dark:border-slate-700"
                />
              ))}
            </div>
          ))}
        </div>
      );

    case 'warehouse_bins':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between text-[9px] font-medium text-slate-500 dark:text-slate-400">
            <span>ZONE A · KỆ BIN FEFO</span>
            <span className="font-mono text-amber-700 dark:text-amber-400">HSD &lt; 30N</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {['A1-01', 'A1-02', 'A2-01', 'A2-02', 'B1-01', 'B1-02', 'B2-01', 'B2-02'].map((bin, i) => (
              <div
                key={bin}
                className={`rounded px-1 py-1 text-center font-mono text-[9px] font-semibold border ${
                  i === 1 || i === 6
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {bin}
              </div>
            ))}
          </div>
        </div>
      );

    case 'cash_vault':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
              KÉT CHI NHÁNH &amp; NỘP COD
            </span>
            <span className="font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
              +100% KHỚP
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              { name: 'Quỹ Tổng', pct: '82%', color: 'bg-emerald-500' },
              { name: 'CH Quận 1', pct: '56%', color: 'bg-teal-500' },
              { name: 'COD Giao nhận', pct: '38%', color: 'bg-amber-500' },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-2">
                <span className="w-16 truncate text-[9px] text-slate-600 dark:text-slate-400">
                  {row.name}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-xs bg-slate-200/80 dark:bg-slate-800">
                  <div className={`h-full ${row.color}`} style={{ width: row.pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'accounting_ledger':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="grid grid-cols-4 gap-1 border-b border-slate-200 pb-1 text-[9px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>TK</span>
            <span className="col-span-2">Diễn giải TT200</span>
            <span className="text-right">Phát sinh</span>
          </div>
          {[
            { tk: '131', desc: 'Thu công nợ SO', amt: '48.5tr', tone: 'text-emerald-700 dark:text-emerald-400' },
            { tk: '111', desc: 'Nộp két chi nhánh', amt: '24.0tr', tone: 'text-slate-700 dark:text-slate-300' },
            { tk: '331', desc: 'Thanh toán NCC', amt: '19.2tr', tone: 'text-rose-600 dark:text-rose-400' },
          ].map((r) => (
            <div key={r.tk} className="grid grid-cols-4 gap-1 text-[9px] font-mono">
              <span className="font-bold text-indigo-700 dark:text-indigo-400">{r.tk}</span>
              <span className="col-span-2 truncate font-sans text-slate-600 dark:text-slate-300">
                {r.desc}
              </span>
              <span className={`text-right font-semibold tabular-nums ${r.tone}`}>{r.amt}</span>
            </div>
          ))}
        </div>
      );

    case 'hrm_org':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="rounded border border-indigo-300 bg-white px-2.5 py-1 text-[9px] font-bold text-indigo-700 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300">
            BOD / CEO
          </div>
          <div className="h-2.5 w-px bg-slate-300 dark:bg-slate-700" />
          <div className="relative flex w-4/5 items-start justify-between border-t border-slate-300 pt-2 dark:border-slate-700">
            {['CFO', 'CCO', 'HRD', 'SCM'].map((node) => (
              <div
                key={node}
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {node}
              </div>
            ))}
          </div>
        </div>
      );

    case 'dms_route':
    case 'fleet_map':
      return (
        <div className="relative flex h-24 w-full items-center justify-between overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
          <svg
            viewBox="0 0 220 68"
            className="h-full w-full"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 52 C 52 52, 58 18, 108 26 C 148 32, 162 14, 204 20"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray="4 3"
              className="text-sky-500 dark:text-sky-400"
            />
            <circle cx="14" cy="52" r="5" className="fill-indigo-600" />
            <circle cx="72" cy="28" r="4.5" className="fill-sky-500" />
            <circle cx="136" cy="25" r="4.5" className="fill-amber-500" />
            <circle cx="204" cy="20" r="5" className="fill-emerald-600" />
          </svg>
          <div className="pointer-events-none absolute left-2.5 top-2 text-[9px] font-mono font-semibold text-slate-500 dark:text-slate-400">
            KHO DC → 4 ĐIỂM · 18.4 KM
          </div>
          <div className="pointer-events-none absolute right-2.5 bottom-1.5 text-[9px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
            COD + POD
          </div>
        </div>
      );

    case 'pos_counter':
    case 'kds_kitchen':
      return (
        <div className="grid h-24 w-full grid-cols-12 gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="col-span-7 grid grid-cols-3 gap-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`rounded border ${
                  i === 0 || i === 4
                    ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50'
                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                }`}
              />
            ))}
          </div>
          <div className="col-span-5 flex flex-col justify-between rounded border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-3/5 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="h-3.5 w-full rounded bg-rose-600/90 text-center text-[8px] font-bold leading-3.5 text-white">
              VIETQR
            </div>
          </div>
        </div>
      );

    case 'approval_flow':
    case 'esign_doc':
      return (
        <div className="flex h-24 w-full flex-col justify-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-1">
            {['Cấp 1 · Trình', 'Cấp 2 · Kế toán', 'Cấp 3 · BOD'].map((step, idx) => (
              <React.Fragment key={step}>
                <div
                  className={`flex-1 rounded border px-1.5 py-1 text-center text-[9px] font-semibold ${
                    idx < 2
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {step}
                </div>
                {idx < 2 && <span className="text-[10px] text-slate-400">→</span>}
              </React.Fragment>
            ))}
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 dark:text-slate-400">
            <span>SHA-256 VERIFIED</span>
            <span className="text-indigo-700 dark:text-indigo-400">LUỒNG DUYỆT SỐ</span>
          </div>
        </div>
      );

    default:
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between">
            <div className="h-2 w-20 rounded bg-slate-300 dark:bg-slate-700" />
            <div className="h-2 w-10 rounded bg-indigo-500/80" />
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
            <div className="h-2.5 w-11/12 rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
            <div className="h-2.5 w-4/5 rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
          </div>
        </div>
      );
  }
};

export const ErpRoleHomeDashboard: React.FC<ErpRoleHomeDashboardProps> = ({
  rbac,
  state,
  allModuleIds,
  canSwitchRole,
  onOpenModule,
  onOpenAppLauncher,
}) => {
  const [viewMode, setViewMode] = useState<ErpHomeViewMode>(() => {
    try {
      const saved = localStorage.getItem(ERP_HOME_VIEW_STORAGE_KEY);
      if (saved === 'icons' || saved === 'folders' || saved === 'showcase') return saved;
    } catch {
      // ignore storage errors
    }
    return 'icons';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<CompanyDepartmentId | 'all'>('all');
  const [showLockedModules, setShowLockedModules] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [expandAllFolders, setExpandAllFolders] = useState(false);
  const [positionDashboardOpen, setPositionDashboardOpen] = useState(false);

  const handleSetViewMode = (mode: ErpHomeViewMode) => {
    setViewMode(mode);
    setPositionDashboardOpen(false);
    if (mode !== 'folders') {
      setActiveFolderId(null);
    }
    try {
      localStorage.setItem(ERP_HOME_VIEW_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    setActiveFolderId(null);
    setPositionDashboardOpen(false);
  }, [rbac.roleId]);

  const profile = useMemo(() => buildRoleDashboardProfile(rbac, state), [rbac, state]);
  const dashboardMeta = useMemo(() => getPositionDashboardMeta(rbac), [rbac]);
  const urgentTaskCount = useMemo(
    () => profile.focusTasks.filter((t) => t.urgent).length,
    [profile.focusTasks]
  );

  const { roleCoreSpecs, universalSpecs, allowedSpecs, lockedSpecs } = useMemo(() => {
    const core: OdooModuleShowcaseSpec[] = [];
    const universal: OdooModuleShowcaseSpec[] = [];
    const locked: OdooModuleShowcaseSpec[] = [];
    const seen = new Set<ErpSubModuleId>();

    // Prioritize role's explicit allowedModules order first so primary screens appear first!
    const rawAllowed = rbac.allowedModules || [];
    const isAll = (rawAllowed as string[]).includes('ALL');

    const orderedIds: ErpSubModuleId[] = isAll
      ? [
          ...EXECUTIVE_PRIORITY_MODULE_ORDER.filter((id) => allModuleIds.includes(id)),
          ...allModuleIds.filter((id) => !EXECUTIVE_PRIORITY_MODULE_ORDER.includes(id)),
        ]
      : [
          ...(rawAllowed as ErpSubModuleId[]).filter((id) => allModuleIds.includes(id)),
          ...UNIVERSAL_EMPLOYEE_MODULES.filter((id) => allModuleIds.includes(id)),
          ...allModuleIds.filter((id) => !(rawAllowed as ErpSubModuleId[]).includes(id)),
        ];

    for (const id of orderedIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const spec = ODOO_MODULE_SHOWCASE[id];
      if (!spec) continue;
      if (isModuleAllowedForRbac(rbac, id)) {
        if (isUniversalEmployeeModule(id)) {
          universal.push(spec);
        } else {
          core.push(spec);
        }
      } else {
        locked.push(spec);
      }
    }

    // Order universal modules consistently for instant muscle-memory recognition
    const orderedUniversal = UNIVERSAL_EMPLOYEE_MODULES.map((id) =>
      universal.find((u) => u.id === id)
    ).filter((s): s is OdooModuleShowcaseSpec => Boolean(s));

    return {
      roleCoreSpecs: core,
      universalSpecs: orderedUniversal,
      allowedSpecs: [...core, ...orderedUniversal],
      lockedSpecs: locked,
    };
  }, [rbac, allModuleIds]);

  const filterSpecs = (list: OdooModuleShowcaseSpec[]) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.shortLabel.toLowerCase().includes(q) ||
        m.tagline.toLowerCase().includes(q) ||
        m.categoryLabel.toLowerCase().includes(q)
    );
  };

  const dashboardMatchesSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      'dashboard'.includes(q) ||
      'tổng quan'.includes(q) ||
      'kpi'.includes(q) ||
      dashboardMeta.shortLabel.toLowerCase().includes(q) ||
      dashboardMeta.positionLabel.toLowerCase().includes(q)
    );
  }, [searchQuery, dashboardMeta]);

  const filteredCore = useMemo(() => filterSpecs(roleCoreSpecs), [roleCoreSpecs, searchQuery]);
  const filteredUniversal = useMemo(() => filterSpecs(universalSpecs), [universalSpecs, searchQuery]);
  const filteredAllowed = useMemo(
    () => [...filteredCore, ...filteredUniversal],
    [filteredCore, filteredUniversal]
  );

  const resolvedFolders = useMemo<ResolvedOdooFolder[]>(() => {
    const assigned = new Set<ErpSubModuleId>();
    const allById = new Map<ErpSubModuleId, OdooModuleShowcaseSpec>();
    for (const spec of [...filteredCore, ...filteredUniversal]) {
      allById.set(spec.id, spec);
    }

    const folders: ResolvedOdooFolder[] = [];
    for (const def of ODOO_FOLDER_DEFINITIONS) {
      const mods: OdooModuleShowcaseSpec[] = [];
      for (const id of def.moduleIds) {
        const spec = allById.get(id);
        if (spec) {
          mods.push(spec);
          assigned.add(id);
        }
      }
      const includeDash = Boolean(def.includesPositionDashboard && dashboardMatchesSearch);
      if (mods.length > 0 || includeDash) {
        folders.push({
          id: def.id,
          name: def.name,
          subtitle: def.subtitle,
          includesPositionDashboard: includeDash,
          isUniversal: Boolean(def.isUniversal),
          modules: mods,
        });
      }
    }

    const unassigned = [...filteredCore, ...filteredUniversal].filter((s) => !assigned.has(s.id));
    if (unassigned.length > 0) {
      folders.push({
        id: 'other_apps',
        name: 'Phân hệ Mở rộng khác',
        subtitle: 'Các ứng dụng chuyên biệt khác trong quyền hạn',
        includesPositionDashboard: false,
        isUniversal: false,
        modules: unassigned,
      });
    }

    return folders;
  }, [filteredCore, filteredUniversal, dashboardMatchesSearch]);

  const activeFolder = useMemo(
    () => (activeFolderId ? resolvedFolders.find((f) => f.id === activeFolderId) || null : null),
    [activeFolderId, resolvedFolders]
  );

  const roleSwitcherOptions = useMemo(() => {
    if (selectedDeptFilter === 'all') return COMPANY_DEMO_ACCOUNTS;
    return COMPANY_DEMO_ACCOUNTS.filter((a) => a.departmentId === selectedDeptFilter);
  }, [selectedDeptFilter]);

  const accountSpec = rbac.accountSpec;
  const displayName = accountSpec?.fullName || rbac.roleName;
  const DashboardIcon = dashboardMeta.icon;

  const permissionItems = [
    { label: 'Xem Giá vốn & Biên LN', ok: rbac.canViewCostAndMargin },
    { label: 'Phê duyệt Đơn hàng', ok: rbac.canApproveOrders },
    { label: 'Khóa / Mở sổ Kỳ KT', ok: rbac.canClosePeriod },
    { label: 'Xuất dữ liệu Excel', ok: rbac.canExportExcel },
    { label: 'Quản lý Bảng giá', ok: rbac.canManagePricing },
    { label: 'Thu hồi Lô hàng FEFO', ok: rbac.canRecallLots },
    { label: 'Vượt trần Guardrail', ok: rbac.canOverrideGuardrail },
    { label: 'Phát hành HĐĐT VAT', ok: rbac.canIssueVatInvoice },
  ];

  const renderOdooAppTile = (mod: OdooModuleShowcaseSpec) => {
    const Icon = mod.icon;
    const live = mod.liveSummary(state, rbac);
    const iconColor = ODOO_ICON_COLOR_BY_MODULE[mod.id] || 'text-indigo-600 dark:text-indigo-400';
    const tileLabel =
      mod.id === 'system_setup'
        ? 'Cài đặt'
        : mod.id === 'hrm_suite'
          ? 'Nhân sự HRM'
          : mod.id === 'reports_hub'
            ? 'Báo cáo Odoo'
            : mod.shortLabel;
    return (
      <button
        key={mod.id}
        type="button"
        onClick={() => onOpenModule(mod.id)}
        title={mod.title}
        className="group flex flex-col items-center text-center focus-visible:outline-none cursor-pointer"
      >
        <div className="relative flex h-[50px] w-[50px] sm:h-[54px] sm:w-[54px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.05)] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-[0_6px_14px_rgba(15,23,42,0.09)] group-focus-visible:ring-2 group-focus-visible:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
          <Icon className={`h-6 w-6 ${iconColor}`} />
          {live.badgeCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex min-w-[17px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white tabular-nums shadow-xs">
              {live.badgeCount}
            </span>
          )}
        </div>
        <span className="mt-1.5 max-w-[88px] text-[11px] font-medium text-slate-700 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white leading-tight line-clamp-1">
          {tileLabel}
        </span>
      </button>
    );
  };

  const renderPositionDashboardTile = () => (
    <button
      key="position-dashboard"
      type="button"
      onClick={() => setPositionDashboardOpen(true)}
      title={dashboardMeta.title}
      className="group flex flex-col items-center text-center focus-visible:outline-none cursor-pointer"
    >
      <div className="relative flex h-[50px] w-[50px] sm:h-[54px] sm:w-[54px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.05)] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-[0_6px_14px_rgba(15,23,42,0.09)] group-focus-visible:ring-2 group-focus-visible:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
        <DashboardIcon className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
        {urgentTaskCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex min-w-[17px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white tabular-nums shadow-xs">
            {urgentTaskCount}
          </span>
        )}
      </div>
      <span className="mt-1.5 max-w-[88px] text-[11px] font-medium text-slate-700 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white leading-tight line-clamp-1">
        Dashboard KPI
      </span>
    </button>
  );

  // Unified ordered app list for clean Odoo Home Grid (with 'Cài đặt' placed at the very end)
  const unifiedOdooGridModules = useMemo(() => {
    const combined = [...filteredCore, ...filteredUniversal];
    const uniqueMap = new Map<ErpSubModuleId, OdooModuleShowcaseSpec>();
    for (const m of combined) {
      if (!uniqueMap.has(m.id)) uniqueMap.set(m.id, m);
    }
    const ordered = Array.from(uniqueMap.values()).sort((a, b) => {
      const ia = EXECUTIVE_PRIORITY_MODULE_ORDER.indexOf(a.id);
      const ib = EXECUTIVE_PRIORITY_MODULE_ORDER.indexOf(b.id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    return ordered;
  }, [filteredCore, filteredUniversal]);

  const settingsModuleSpec = unifiedOdooGridModules.find((m) => m.id === 'system_setup') || null;
  const nonSettingsGridModules = unifiedOdooGridModules.filter((m) => m.id !== 'system_setup');
  const appStoreMatchesSearch =
    !searchQuery.trim() || 'ứng dụng kho ứng dụng apps store'.includes(searchQuery.trim().toLowerCase());

  return (
    <div className="space-y-3">
      {/* 1. COMPACT SINGLE-ROW ROLE HOME UTILITY BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Compact App Filter */}
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (positionDashboardOpen && e.target.value.trim()) {
                setPositionDashboardOpen(false);
              }
            }}
            placeholder="Lọc nhanh ứng dụng..."
            className="h-8 w-full rounded-lg border border-slate-200/80 bg-slate-50/70 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Right: Role Selector + Compact View Switch + Profile */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {canSwitchRole && (
            <select
              aria-label="Chọn vai trò nhân sự để xem Bàn làm việc"
              value={rbac.roleId}
              onChange={(e) => setActiveDemoRoleId(e.target.value || null)}
              className="h-8 max-w-[215px] rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {COMPANY_DEPARTMENTS.map((dept) => {
                const deptAccounts = COMPANY_DEMO_ACCOUNTS.filter(
                  (acc) => acc.departmentId === dept.id
                );
                if (deptAccounts.length === 0) return null;
                return (
                  <optgroup key={dept.id} label={dept.name}>
                    {deptAccounts.map((acc) => (
                      <option key={acc.roleId} value={acc.roleId}>
                        {acc.titleVi} — {acc.fullName}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          )}

          {rbac.isDemoImpersonating && (
            <button
              type="button"
              onClick={() => setActiveDemoRoleId(null)}
              className="inline-flex h-8 items-center rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              Về CEO
            </button>
          )}

          <div className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50/70 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => {
                setPositionDashboardOpen(false);
                handleSetViewMode('icons');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                !positionDashboardOpen && viewMode === 'icons'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              title="Lưới Icon Odoo"
            >
              <Grid3x3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lưới</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPositionDashboardOpen(false);
                handleSetViewMode('folders');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                !positionDashboardOpen && viewMode === 'folders'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              title="Nhóm theo Thư mục"
            >
              <Folder className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Thư mục</span>
            </button>
            <button
              type="button"
              onClick={() => setPositionDashboardOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                positionDashboardOpen
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              title={dashboardMeta.title}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Báo cáo</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              openEmployeeProfileModal({
                roleId: rbac.roleId,
                employeeCode: accountSpec?.employeeCode,
                name: displayName,
              })
            }
            title={`Hồ sơ 360° & Sơ đồ tổ chức · ${displayName} (${rbac.roleName})`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded bg-indigo-600 text-[10px] font-bold text-white">
              {getInitials(displayName)}
            </span>
            <span className="hidden md:inline max-w-[115px] truncate">{displayName}</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. DEDICATED PER-POSITION DASHBOARD (WHEN CLICKING DASHBOARD ICON)    */}
      {/* ===================================================================== */}
      {positionDashboardOpen ? (
        <div className="space-y-4">
          {/* Breadcrumb Back Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setPositionDashboardOpen(false)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Lưới Ứng dụng
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-xs ${dashboardMeta.iconTileClass}`}
                >
                  <DashboardIcon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {dashboardMeta.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {profile.subline}
                  </p>
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {allowedSpecs.length} phân hệ đang mở · {urgentTaskCount} đầu việc cần xử lý
            </div>
          </div>

          {/* 4-Column Role-Tailored Live KPI Strip */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {profile.kpis.map((kpi) => {
              const allowed = isModuleAllowedForRbac(rbac, kpi.targetModule);
              return (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => {
                    if (allowed) onOpenModule(kpi.targetModule);
                  }}
                  className={`group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors dark:border-slate-800 dark:bg-slate-900 ${
                    allowed
                      ? 'hover:border-[#00552B]/60 dark:hover:border-[#C6A667]/60 cursor-pointer'
                      : 'cursor-default'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </span>
                    {allowed && (
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]" />
                    )}
                  </div>
                  <div
                    className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums ${
                      KPI_TONE_CLASS[kpi.tone] || KPI_TONE_CLASS.default
                    }`}
                  >
                    {kpi.value}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {kpi.hint}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Daily Focus Queue + Active Role RBAC Capability Matrix */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left 7 Cols: Role Priority Actions */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Tác vụ trọng tâm hôm nay — {rbac.roleName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Danh sách công việc ưu tiên tổng hợp trực tiếp từ dữ liệu vận hành theo đúng phòng ban
                </p>
              </div>

              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {profile.focusTasks.map((task) => {
                  const canOpen = isModuleAllowedForRbac(rbac, task.targetModule);
                  return (
                    <div
                      key={task.title}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {task.title}
                          </span>
                          {task.urgent && (
                            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              · Cần xử lý
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {task.detail}
                        </p>
                      </div>

                      {canOpen && (
                        <button
                          type="button"
                          onClick={() => onOpenModule(task.targetModule)}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#00552B]/30 bg-[#00552B]/[0.06] px-3 text-xs font-semibold text-[#00552B] hover:bg-[#00552B]/15 whitespace-nowrap cursor-pointer dark:border-[#C6A667]/40 dark:bg-[#C6A667]/10 dark:text-[#C6A667]"
                        >
                          {task.actionLabel}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right 5 Cols: Active RBAC Capability Summary */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Quyền hạn Thực thi (RBAC)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Áp dụng tức thì cho vị trí {rbac.roleName}
                  </p>
                </div>
                <ShieldCheck className="h-4.5 w-4.5 text-[#00552B] dark:text-[#C6A667]" />
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {permissionItems.map((perm) => (
                  <div
                    key={perm.label}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                      {perm.label}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        perm.ok
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {perm.ok ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Được cấp
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" />
                          Khóa
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Role Core Operational Live Metrics Snapshot */}
          {roleCoreSpecs.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Tình trạng trực tiếp các phân hệ của {rbac.roleName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Bấm vào bất kỳ phân hệ nào để đi sâu xử lý nghiệp vụ ngay
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {roleCoreSpecs.map((mod) => {
                  const Icon = mod.icon;
                  const live = mod.liveSummary(state, rbac);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-left transition-all hover:border-[#00552B]/40 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-[#C6A667]/50 dark:hover:bg-slate-900 cursor-pointer"
                    >
                      <div
                        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs ${mod.iconTileClass}`}
                      >
                        <Icon className="h-5 w-5" />
                        {live.badgeCount > 0 && (
                          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white tabular-nums">
                            {live.badgeCount}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#00552B] dark:text-white dark:group-hover:text-[#C6A667] truncate">
                          {mod.shortLabel}
                        </div>
                        <div
                          className={`font-mono text-[11px] font-semibold tabular-nums truncate ${mod.accentTextClass}`}
                        >
                          {live.primary}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {live.secondary}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:translate-x-0.5 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* ===================================================================== */
        /* 3. SERENE ODOO HOME APP LAUNCHER (PURE ICON GRID / FOLDERS / SHOWCASE)*/
        /* ===================================================================== */
        <section
          className={
            viewMode === 'icons'
              ? 'rounded-2xl border border-slate-200/70 bg-gradient-to-b from-[#F4F5FA] via-[#F7F8FC] to-[#F3F4F9] px-3 py-4 sm:px-5 sm:py-5 dark:border-slate-800/80 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900'
              : 'rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900'
          }
        >
          {/* =============================================================== */}
          {/* VIEW MODE 1: HIGH-DENSITY SINGLE-SCREEN ODOO ICON GRID         */}
          {/* =============================================================== */}
          {viewMode === 'icons' && (
            <div className="mx-auto max-w-[1440px]">
              {(dashboardMatchesSearch ||
                nonSettingsGridModules.length > 0 ||
                appStoreMatchesSearch ||
                Boolean(settingsModuleSpec)) && (
                <div className="grid grid-cols-4 gap-x-2.5 gap-y-3.5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-11 2xl:grid-cols-12">
                  {nonSettingsGridModules.map((mod) => renderOdooAppTile(mod))}
                  {dashboardMatchesSearch && renderPositionDashboardTile()}
                  {onOpenAppLauncher && appStoreMatchesSearch && (
                    <button
                      key="odoo-app-store-tile"
                      type="button"
                      onClick={onOpenAppLauncher}
                      title="Kho Ứng dụng ROAR ERP (Cài đặt & Quản lý phân hệ)"
                      className="group flex flex-col items-center text-center focus-visible:outline-none cursor-pointer"
                    >
                      <div className="relative flex h-[50px] w-[50px] sm:h-[54px] sm:w-[54px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.05)] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-[0_6px_14px_rgba(15,23,42,0.09)] group-focus-visible:ring-2 group-focus-visible:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
                        <LayoutGrid className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <span className="mt-1.5 max-w-[88px] text-[11px] font-medium text-slate-700 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white leading-tight line-clamp-1">
                        Ứng dụng
                      </span>
                    </button>
                  )}
                  {settingsModuleSpec && renderOdooAppTile(settingsModuleSpec)}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW MODE 2: ODOO APP FOLDERS (TAILORED PER ACCOUNT)            */}
          {/* =============================================================== */}
          {viewMode === 'folders' && (
            <div className="mt-4 space-y-4">
              {activeFolder && !searchQuery.trim() ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(null)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Tất cả thư mục
                      </button>
                      <FolderOpen className="h-4 w-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {activeFolder.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        · {activeFolder.modules.length + (activeFolder.includesPositionDashboard ? 1 : 0)} ứng dụng
                      </span>
                    </div>

                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {resolvedFolders.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setActiveFolderId(f.id)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            f.id === activeFolder.id
                              ? 'bg-[#00552B] text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-200/70 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {f.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                    {activeFolder.includesPositionDashboard && renderPositionDashboardTile()}
                    {activeFolder.modules.map((mod) => renderOdooAppTile(mod))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {resolvedFolders.length} thư mục nghiệp vụ theo quyền của <strong className="text-slate-800 dark:text-slate-200">{rbac.roleName}</strong> · Bấm vào thư mục để mở các ứng dụng bên trong
                    </p>
                    {!searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => setExpandAllFolders((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {expandAllFolders ? (
                          <>
                            <Folder className="h-3.5 w-3.5" />
                            Thu gọn thành Thư mục
                          </>
                        ) : (
                          <>
                            <FolderOpen className="h-3.5 w-3.5" />
                            Mở sẵn tất cả thư mục
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {expandAllFolders || searchQuery.trim().length > 0 ? (
                    <div className="space-y-5">
                      {resolvedFolders.map((folder) => {
                        const count = folder.modules.length + (folder.includesPositionDashboard ? 1 : 0);
                        return (
                          <div
                            key={folder.id}
                            className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/40"
                          >
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <FolderOpen className="h-4 w-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {folder.name}
                                </h4>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                  ({count} ứng dụng)
                                </span>
                              </div>
                            </div>
                            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                              {folder.includesPositionDashboard && renderPositionDashboardTile()}
                              {folder.modules.map((mod) => renderOdooAppTile(mod))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {resolvedFolders.map((folder) => {
                        const itemCount =
                          folder.modules.length + (folder.includesPositionDashboard ? 1 : 0);
                        const folderBadgeCount =
                          (folder.includesPositionDashboard ? urgentTaskCount : 0) +
                          folder.modules.reduce(
                            (sum, m) => sum + (m.liveSummary(state, rbac).badgeCount || 0),
                            0
                          );
                        const previewItems: Array<{
                          key: string;
                          Icon: React.ComponentType<{ className?: string }>;
                          tileClass: string;
                        }> = [];
                        if (folder.includesPositionDashboard) {
                          previewItems.push({
                            key: 'dash',
                            Icon: DashboardIcon,
                            tileClass: dashboardMeta.iconTileClass,
                          });
                        }
                        for (const mod of folder.modules) {
                          if (previewItems.length >= 4) break;
                          previewItems.push({
                            key: mod.id,
                            Icon: mod.icon,
                            tileClass: mod.iconTileClass,
                          });
                        }
                        const previewNames = [
                          ...(folder.includesPositionDashboard ? [dashboardMeta.shortLabel] : []),
                          ...folder.modules.slice(0, 3).map((m) => m.shortLabel),
                        ].join(' · ');

                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => setActiveFolderId(folder.id)}
                            className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 text-left transition-all hover:border-[#00552B]/50 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-[#C6A667]/60 dark:hover:bg-slate-900 cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-3">
                              {/* OS / Odoo 2x2 Mini App Icon Folder Cluster */}
                              <div className="relative grid h-16 w-16 shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xs transition-transform group-hover:scale-105 dark:border-slate-700 dark:bg-slate-900">
                                {previewItems.map((item) => {
                                  const MiniIcon = item.Icon;
                                  return (
                                    <div
                                      key={item.key}
                                      className={`flex items-center justify-center rounded-md ${item.tileClass}`}
                                    >
                                      <MiniIcon className="h-3.5 w-3.5" />
                                    </div>
                                  );
                                })}
                                {Array.from({ length: Math.max(0, 4 - previewItems.length) }).map(
                                  (_, idx) => (
                                    <div
                                      key={`empty-${idx}`}
                                      className="rounded-md bg-slate-100 dark:bg-slate-800"
                                    />
                                  )
                                )}
                                {folderBadgeCount > 0 && (
                                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                                    {folderBadgeCount}
                                  </span>
                                )}
                              </div>

                              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                {itemCount} ứng dụng
                              </span>
                            </div>

                            <div className="mt-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#00552B] dark:text-white dark:group-hover:text-[#C6A667] truncate">
                                  {folder.name}
                                </h4>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]" />
                              </div>
                              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                {previewNames}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW MODE 3: SCREEN SHOWCASE WIREFRAME CARDS                    */}
          {/* =============================================================== */}
          {viewMode === 'showcase' && (
            <>
              {(dashboardMatchesSearch || filteredCore.length > 0) && (
                <div className="mt-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Dashboard Vị trí &amp; Phân hệ Nghiệp vụ ({filteredCore.length + (dashboardMatchesSearch ? 1 : 0)})
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cấp theo chức danh &amp; phòng ban
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {dashboardMatchesSearch && (
                      <button
                        type="button"
                        onClick={() => setPositionDashboardOpen(true)}
                        className="group flex flex-col justify-between rounded-xl border border-[#00552B]/35 bg-[#00552B]/[0.03] p-4 text-left transition-all hover:border-[#00552B] hover:bg-white hover:shadow-sm dark:border-[#C6A667]/40 dark:bg-[#C6A667]/[0.05] dark:hover:border-[#C6A667] dark:hover:bg-slate-900 cursor-pointer"
                      >
                        <div className="space-y-3">
                          <ScreenMiniShowcase kind="executive_cockpit" />
                          <div className="flex items-start gap-3">
                            <div
                              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:scale-105 ${dashboardMeta.iconTileClass}`}
                            >
                              <DashboardIcon className="h-5 w-5" />
                              {urgentTaskCount > 0 && (
                                <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                                  {urgentTaskCount}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Dashboard theo Vị trí
                              </div>
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#00552B] dark:text-white dark:group-hover:text-[#C6A667] truncate">
                                {dashboardMeta.title}
                              </h4>
                              <div
                                className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${dashboardMeta.accentTextClass}`}
                              >
                                {profile.kpis[0]?.label}: {profile.kpis[0]?.value}
                              </div>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                            {dashboardMeta.tagline}
                          </p>
                        </div>
                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <span className="truncate">
                            {profile.kpis.length} chỉ số KPI · {profile.focusTasks.length} tác vụ hôm nay
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0">
                            Mở Dashboard
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    )}

                    {filteredCore.map((mod) => {
                      const Icon = mod.icon;
                      const live = mod.liveSummary(state, rbac);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => onOpenModule(mod.id)}
                          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-[#00552B]/60 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-[#C6A667]/60 cursor-pointer"
                        >
                          <div className="space-y-3">
                            <ScreenMiniShowcase kind={mod.previewKind} />
                            <div className="flex items-start gap-3">
                              <div
                                className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:scale-105 ${mod.iconTileClass}`}
                              >
                                <Icon className="h-5 w-5" />
                                {live.badgeCount > 0 && (
                                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                                    {live.badgeCount}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {mod.categoryLabel}
                                </div>
                                <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#00552B] dark:text-white dark:group-hover:text-[#C6A667] truncate">
                                  {mod.title}
                                </h4>
                                <div
                                  className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${mod.accentTextClass}`}
                                >
                                  {live.primary}
                                </div>
                              </div>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                              {mod.tagline}
                            </p>
                          </div>
                          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <span className="truncate">{live.secondary}</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0">
                              Mở màn hình
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredUniversal.length > 0 && (
                <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Tiện ích Chung Toàn Công ty ({filteredUniversal.length} phân hệ mọi nhân sự đều có)
                      </h4>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Ngày nghỉ phép, Thảo luận, Phê duyệt, Ký tên điện tử, Kiến thức &amp; Học tập, Sự kiện &amp; Khảo sát, Tài liệu, Ca làm &amp; Chấm công
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredUniversal.map((mod) => {
                      const Icon = mod.icon;
                      const live = mod.liveSummary(state, rbac);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => onOpenModule(mod.id)}
                          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-left transition-all hover:border-[#00552B]/60 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-[#C6A667]/60 dark:hover:bg-slate-900 cursor-pointer"
                        >
                          <div className="space-y-3">
                            <ScreenMiniShowcase kind={mod.previewKind} />
                            <div className="flex items-start gap-3">
                              <div
                                className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:scale-105 ${mod.iconTileClass}`}
                              >
                                <Icon className="h-5 w-5" />
                                {live.badgeCount > 0 && (
                                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                                    {live.badgeCount}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {mod.categoryLabel}
                                </div>
                                <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#00552B] dark:text-white dark:group-hover:text-[#C6A667] truncate">
                                  {mod.title}
                                </h4>
                                <div
                                  className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${mod.accentTextClass}`}
                                >
                                  {live.primary}
                                </div>
                              </div>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                              {mod.tagline}
                            </p>
                          </div>
                          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <span className="truncate">{live.secondary}</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0">
                              Mở màn hình
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {!dashboardMatchesSearch && filteredAllowed.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Không tìm thấy ứng dụng nào khớp từ khóa &ldquo;{searchQuery}&rdquo; trong phạm vi phân quyền của vai trò này.
            </div>
          )}

          {/* Collapsible Locked Modules Transparency Bar (hidden in calm Odoo icons view) */}
          {viewMode !== 'icons' && lockedSpecs.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowLockedModules((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {showLockedModules ? 'Ẩn' : 'Xem'} {lockedSpecs.length} phân hệ ngoài phạm vi phân quyền của {rbac.roleName}
                </span>
                {showLockedModules ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showLockedModules && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {lockedSpecs.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <div
                        key={mod.id}
                        className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-2.5 py-2 opacity-65 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {mod.shortLabel}
                        </span>
                        <Lock className="ml-auto h-3 w-3 shrink-0 text-slate-400" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

/**
 * Compact Odoo Role Launcher Strip rendered on the main Overview Dashboard right upon login.
 * Displays the logged-in employee's Odoo app icon tiles + 1-click button to enter full Role Home Showcase.
 */
interface DashboardOdooRoleStripProps {
  isManager: boolean;
  onLaunchErpModule: (moduleId: ErpSubModuleId) => void;
  onOpenFullRoleDashboard: () => void;
}

export const DashboardOdooRoleStrip: React.FC<DashboardOdooRoleStripProps> = ({
  isManager,
  onLaunchErpModule,
  onOpenFullRoleDashboard,
}) => {
  const [roleTick, setRoleTick] = useState(0);
  const [showAllTiles, setShowAllTiles] = useState(false);

  React.useEffect(() => {
    return subscribeDemoRoleChange(() => {
      setRoleTick((t) => t + 1);
      setShowAllTiles(false);
    });
  }, []);

  const effectiveRbac = useMemo(() => {
    void roleTick;
    return resolveEffectiveErpRbac(null, isManager);
  }, [isManager, roleTick]);

  const rbac = effectiveRbac.accountSpec || COMPANY_DEMO_ACCOUNTS[0];

  const { coreRoleModules, universalModules, totalCount } = useMemo(() => {
    const isAll = (effectiveRbac.allowedModules as string[]).includes('ALL');
    const rawIds: ErpSubModuleId[] = isAll
      ? EXECUTIVE_PRIORITY_MODULE_ORDER
      : (effectiveRbac.allowedModules as ErpSubModuleId[]);

    const coreIds = Array.from(
      new Set(rawIds.filter((id) => !isUniversalEmployeeModule(id)))
    );
    const core = coreIds
      .map((id) => ODOO_MODULE_SHOWCASE[id])
      .filter((spec): spec is OdooModuleShowcaseSpec => Boolean(spec));

    const universal = UNIVERSAL_EMPLOYEE_MODULES.map((id) => ODOO_MODULE_SHOWCASE[id]).filter(
      (spec): spec is OdooModuleShowcaseSpec => Boolean(spec)
    );

    return {
      coreRoleModules: core,
      universalModules: universal,
      totalCount: core.length + universal.length,
    };
  }, [effectiveRbac]);

  const visibleCoreModules = showAllTiles ? coreRoleModules : coreRoleModules.slice(0, 12);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              {rbac.employeeCode}
            </span>
            <span aria-hidden="true">·</span>
            <span>{rbac.departmentName}</span>
            <span aria-hidden="true">·</span>
            <span>{rbac.fullName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {totalCount} phân hệ được cấp quyền
            </span>
          </div>
          <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
            Bàn làm việc NEXO — {rbac.titleVi}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isManager && (
            <select
              aria-label="Đổi vai trò xem Bàn làm việc"
              value={rbac.roleId}
              onChange={(e) => {
                setActiveDemoRoleId(e.target.value || null);
                setRoleTick((t) => t + 1);
              }}
              className="h-8.5 max-w-[230px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                <option key={acc.roleId} value={acc.roleId}>
                  {acc.employeeCode} · {acc.titleVi}
                </option>
              ))}
            </select>
          )}
          {coreRoleModules.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllTiles((v) => !v)}
              className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {showAllTiles ? (
                <>
                  Thu gọn
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Xem đủ {totalCount} phân hệ
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenFullRoleDashboard}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap cursor-pointer transition-colors"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Mở Showcase đầy đủ
          </button>
        </div>
      </div>

      {/* Unified Calm Odoo White-Tile App Icon Grid */}
      <div className="mt-4 rounded-xl bg-gradient-to-b from-[#F4F5FA] to-[#F7F8FC] p-5 dark:from-slate-950 dark:to-slate-900/70">
        <div className="mx-auto grid max-w-[760px] grid-cols-3 gap-x-4 gap-y-5 sm:grid-cols-4 md:grid-cols-6">
          {[...visibleCoreModules, ...universalModules].map((mod) => {
            const Icon = mod.icon;
            const iconColor = ODOO_ICON_COLOR_BY_MODULE[mod.id] || 'text-indigo-600 dark:text-indigo-400';
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onLaunchErpModule(mod.id)}
                title={mod.title}
                className="group flex flex-col items-center text-center cursor-pointer"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.05)] transition-all duration-150 group-hover:-translate-y-1 group-hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                  <Icon className={`h-6 w-6 ${iconColor}`} />
                </div>
                <span className="mt-1.5 max-w-[84px] text-[11px] font-medium text-slate-700 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white line-clamp-1">
                  {mod.id === 'system_setup' ? 'Cài đặt' : mod.shortLabel}
                </span>
              </button>
            );
          })}
          {(() => {
            const stripDash = getPositionDashboardMeta(effectiveRbac);
            const StripDashIcon = stripDash.icon;
            return (
              <button
                type="button"
                onClick={onOpenFullRoleDashboard}
                title={stripDash.title}
                className="group flex flex-col items-center text-center cursor-pointer"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.05)] transition-all duration-150 group-hover:-translate-y-1 group-hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                  <StripDashIcon className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <span className="mt-1.5 max-w-[84px] text-[11px] font-medium text-slate-700 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white line-clamp-1">
                  Báo cáo
                </span>
              </button>
            );
          })()}
        </div>
      </div>
    </section>
  );
};
