import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Crown,
  GitBranch,
  Landmark,
  Lock,
  PieChart,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Zap,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { CompactTabBar } from '../ui/CompactTabBar';
import { ErpAnalyticsFlowchartTab } from './ErpAnalyticsFlowchartTab';
import { ErpEnterpriseCockpitTab } from './ErpEnterpriseCockpitTab';
import { ErpEnterpriseControlTab } from './ErpEnterpriseControlTab';
import { ErpEnterpriseOpsFinanceTab } from './ErpEnterpriseOpsFinanceTab';
import { ErpWorkflowAutomationTab } from './ErpWorkflowAutomationTab';
import { ErpDeliveryRouteCodHub } from './ErpDeliveryRouteCodHub';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

type EnterpriseTab =
  | 'delivery_cod_ops'
  | 'control_analytics'
  | 'process_flowcharts'
  | 'executive'
  | 'forecast'
  | 'close_consolidation'
  | 'rebate_guardrails'
  | 'workflows'
  | 'trace_wave'
  | 'budget_bank'
  | 'rbac_audit';

interface ErpEnterpriseSuitePanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

export const ErpEnterpriseSuitePanel: React.FC<ErpEnterpriseSuitePanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
}) => {
  const [tab, setTab] = useState<EnterpriseTab>('control_analytics');

  const counts = useMemo(() => {
    const activeRebates = (state.rebatePrograms || []).filter((r) => r.status !== 'settled').length;
    const activeGuardrails = (state.guardrailRules || []).filter((r) => r.active).length;
    const openRecalls = (state.lotRecalls || []).filter((r) => r.status !== 'closed').length;
    const budgets = (state.budgetControlPlans || []).length;
    const audits = (state.auditDiffLogs || []).length;
    const openPeriods = (state.accountingPeriods || []).filter((p) => p.status !== 'locked').length;
    const activeWorkflows = (state.automationRules || []).filter((r) => r.active).length;
    return {
      rebateGuard: activeRebates + activeGuardrails,
      openRecalls,
      budgets,
      audits,
      openPeriods,
      activeWorkflows,
    };
  }, [state]);

  return (
    <div className="space-y-4">
      <CompactTabBar<EnterpriseTab>
        activeId={tab}
        onChange={setTab}
        items={[
          {
            id: 'delivery_cod_ops',
            label: 'Giao hàng, Cự ly, COD & Két Chuỗi',
            shortLabel: 'Giao hàng/COD/Két',
            icon: Truck,
            count: (state.deliveryTrips || []).length || undefined,
            tone: 'emerald',
          },
          {
            id: 'rbac_audit',
            label: '34 Tài khoản & Phân quyền',
            shortLabel: '34 TK / RBAC',
            icon: ShieldCheck,
            count: 34,
            tone: 'rose',
          },
          {
            id: 'control_analytics',
            label: 'Kiểm soát, Dự báo & Biểu đồ',
            shortLabel: 'Biểu đồ/KS',
            icon: PieChart,
            tone: 'violet',
          },
          {
            id: 'process_flowcharts',
            label: 'Lưu đồ Quy trình Liên thông',
            shortLabel: 'Lưu đồ ERP',
            icon: GitBranch,
            tone: 'teal',
          },
          {
            id: 'executive',
            label: 'Executive & RFM',
            shortLabel: 'Executive',
            icon: Crown,
            tone: 'indigo',
          },
          {
            id: 'forecast',
            label: 'Dự báo Dòng tiền & Nhu cầu',
            shortLabel: 'Dự báo',
            icon: BarChart3,
            tone: 'sky',
          },
          {
            id: 'close_consolidation',
            label: 'Khóa sổ & Hợp nhất',
            shortLabel: 'Khóa sổ',
            icon: Lock,
            count: counts.openPeriods > 0 ? counts.openPeriods : undefined,
            tone: 'emerald',
          },
          {
            id: 'rebate_guardrails',
            label: 'Rebate & Chặn rủi ro',
            shortLabel: 'Rebate/Rủi ro',
            icon: ShieldAlert,
            count: counts.rebateGuard > 0 ? counts.rebateGuard : undefined,
            tone: 'amber',
          },
          {
            id: 'workflows',
            label: 'Tự động hóa (No-Code Workflow)',
            shortLabel: 'Workflow',
            icon: Zap,
            count: counts.activeWorkflows > 0 ? counts.activeWorkflows : undefined,
            tone: 'violet',
          },
          {
            id: 'trace_wave',
            label: 'Truy xuất Lô & Wave Pick',
            shortLabel: 'Truy xuất Lô',
            icon: Truck,
            count: counts.openRecalls > 0 ? counts.openRecalls : undefined,
            tone: 'orange',
          },
          {
            id: 'budget_bank',
            label: 'Ngân sách & Sao kê NH',
            shortLabel: 'Ngân sách/NH',
            icon: Landmark,
            count: counts.budgets > 0 ? counts.budgets : undefined,
            tone: 'teal',
          },
        ]}
        rightSlot={
          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
            <Activity className="h-3.5 w-3.5" />
            <span>Điều hành Cấp cao</span>
          </div>
        }
      />

      {tab === 'delivery_cod_ops' && (
        <ErpDeliveryRouteCodHub
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
        />
      )}

      {(tab === 'control_analytics' || tab === 'process_flowcharts') && (
        <ErpAnalyticsFlowchartTab
          mode={tab}
          state={state}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
        />
      )}

      {(tab === 'executive' || tab === 'forecast') && (
        <ErpEnterpriseCockpitTab
          mode={tab}
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
        />
      )}

      {(tab === 'close_consolidation' || tab === 'rebate_guardrails') && (
        <ErpEnterpriseControlTab
          mode={tab}
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
        />
      )}

      {tab === 'workflows' && (
        <ErpWorkflowAutomationTab
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
        />
      )}

      {(tab === 'trace_wave' || tab === 'budget_bank' || tab === 'rbac_audit') && (
        <ErpEnterpriseOpsFinanceTab
          mode={tab}
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
        />
      )}
    </div>
  );
};
