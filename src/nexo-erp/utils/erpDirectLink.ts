import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../types/erpTypes';
import type { ErpDetailTarget } from '../components/erp/ErpRecordDetailDrawer';
import { isModuleAllowedForRbac, type EffectiveErpRbac } from './erpRbacContext';

export const ERP_DIRECT_OPEN_RECORD_EVENT = 'nexo-erp-direct-open-record';
export const ERP_DIRECT_NAVIGATE_MODULE_EVENT = 'nexo-erp-direct-navigate-module';

export interface ErpDirectRecordRequest {
  target?: ErpDetailTarget;
  code?: string;
  fallbackModule?: ErpSubModuleId;
  label?: string;
}

export function openErpRecordDirect(req: ErpDirectRecordRequest): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ErpDirectRecordRequest>(ERP_DIRECT_OPEN_RECORD_EVENT, { detail: req }));
}

export function openErpRecordByCode(code?: string | null, fallbackModule?: ErpSubModuleId): void {
  const trimmed = (code || '').trim();
  if (!trimmed && !fallbackModule) return;
  openErpRecordDirect({ code: trimmed || undefined, fallbackModule });
}

export function openErpModuleDirect(moduleId: ErpSubModuleId): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ moduleId: ErpSubModuleId }>(ERP_DIRECT_NAVIGATE_MODULE_EVENT, {
      detail: { moduleId },
    })
  );
}

const TARGET_PRIMARY_MODULE: Record<ErpDetailTarget['type'], ErpSubModuleId> = {
  so: 'sales_fmcg',
  rfq: 'procurement_rfq',
  transfer: 'warehouse_wms',
  debt: 'accounting_gl',
  journal: 'accounting_gl',
  cash: 'cash_treasury',
  approval: 'approvals',
  esign: 'esign',
  mo: 'mrp_qc',
  maintenance: 'maintenance',
};

const TARGET_FRIENDLY_NAME: Record<ErpDetailTarget['type'], string> = {
  so: 'Đơn Bán hàng (SO)',
  rfq: 'Đơn Mua hàng (PO/RFQ)',
  transfer: 'Phiếu Nhập / Xuất Kho',
  debt: 'Công nợ Phải thu / Phải trả (131/331)',
  journal: 'Bút toán Sổ cái (GL)',
  cash: 'Phiếu Thu / Chi Quỹ',
  approval: 'Hồ sơ Phê duyệt',
  esign: 'Văn bản Ký điện tử',
  mo: 'Lệnh Sản xuất (MRP)',
  maintenance: 'Phiếu Bảo dưỡng',
};

export function getPrimaryModuleForTarget(target: ErpDetailTarget): ErpSubModuleId {
  return TARGET_PRIMARY_MODULE[target.type];
}

export function getFriendlyNameForTarget(target: ErpDetailTarget): string {
  return TARGET_FRIENDLY_NAME[target.type];
}

/**
 * Checks whether the current user's RBAC role is allowed to open a given ERP record directly.
 * Cross-functional operational links (e.g., Sales opening linked Warehouse Transfer or AR 131 debt,
 * Warehouse opening linked SO/PO, Procurement opening linked AP 331 debt) are permitted whenever
 * the user holds permission for ANY operationally related module in that chain.
 */
export function canRbacOpenDetailTarget(
  rbac: EffectiveErpRbac,
  target: ErpDetailTarget,
  state?: ErpSuiteState | null
): { allowed: boolean; requiredLabel: string } {
  if (
    rbac.roleId === 'ceo' ||
    rbac.roleId === 'system_admin' ||
    Boolean(rbac.accountSpec?.isSuperAdmin) ||
    (rbac.allowedModules as string[]).includes('ALL')
  ) {
    return { allowed: true, requiredLabel: TARGET_FRIENDLY_NAME[target.type] };
  }

  const checkAny = (mods: ErpSubModuleId[]) => mods.some((m) => isModuleAllowedForRbac(rbac, m));

  switch (target.type) {
    case 'so':
      return {
        allowed: checkAny([
          'sales_fmcg',
          'warehouse_wms',
          'accounting_gl',
          'cash_treasury',
          'dms_franchise',
          'fleet',
          'omnichannel_tax',
          'approvals',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.so,
      };
    case 'rfq':
      return {
        allowed: checkAny([
          'procurement_rfq',
          'warehouse_wms',
          'accounting_gl',
          'cash_treasury',
          'mrp_qc',
          'approvals',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.rfq,
      };
    case 'transfer':
      return {
        allowed: checkAny([
          'warehouse_wms',
          'sales_fmcg',
          'procurement_rfq',
          'store_ops',
          'chain_ops',
          'fleet',
          'mrp_qc',
          'accounting_gl',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.transfer,
      };
    case 'debt': {
      const debt = (state?.debtEntries || []).find((d) => d.id === target.id);
      if (debt?.type === 'receivable') {
        return {
          allowed: checkAny([
            'accounting_gl',
            'cash_treasury',
            'sales_fmcg',
            'dms_franchise',
            'chain_finance',
            'enterprise_suite',
          ]),
          requiredLabel: 'Công nợ Phải thu (TK 131)',
        };
      }
      if (debt?.type === 'payable') {
        return {
          allowed: checkAny([
            'accounting_gl',
            'cash_treasury',
            'procurement_rfq',
            'chain_finance',
            'enterprise_suite',
          ]),
          requiredLabel: 'Công nợ Phải trả (TK 331)',
        };
      }
      return {
        allowed: checkAny([
          'accounting_gl',
          'cash_treasury',
          'sales_fmcg',
          'procurement_rfq',
          'chain_finance',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.debt,
      };
    }
    case 'journal':
      return {
        allowed: checkAny([
          'accounting_gl',
          'cash_treasury',
          'chain_finance',
          'power_governance',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.journal,
      };
    case 'cash':
      return {
        allowed: checkAny([
          'cash_treasury',
          'accounting_gl',
          'retail_loyalty',
          'store_ops',
          'chain_finance',
          'enterprise_suite',
        ]),
        requiredLabel: TARGET_FRIENDLY_NAME.cash,
      };
    case 'approval':
      return {
        allowed: checkAny(['approvals', 'enterprise_suite', 'sales_fmcg', 'procurement_rfq', 'accounting_gl']),
        requiredLabel: TARGET_FRIENDLY_NAME.approval,
      };
    case 'esign':
      return {
        allowed: checkAny(['esign', 'hrm_suite', 'procurement_rfq', 'sales_fmcg', 'enterprise_suite']),
        requiredLabel: TARGET_FRIENDLY_NAME.esign,
      };
    case 'mo':
      return {
        allowed: checkAny(['mrp_qc', 'warehouse_wms', 'procurement_rfq', 'accounting_gl', 'enterprise_suite']),
        requiredLabel: TARGET_FRIENDLY_NAME.mo,
      };
    case 'maintenance':
      return {
        allowed: checkAny(['maintenance', 'mrp_qc', 'store_ops', 'enterprise_suite']),
        requiredLabel: TARGET_FRIENDLY_NAME.maintenance,
      };
    default:
      return { allowed: true, requiredLabel: 'Chứng từ ERP' };
  }
}

interface ErpDocLinkProps {
  code?: string | null;
  target?: ErpDetailTarget;
  fallbackModule?: ErpSubModuleId;
  label?: string;
  className?: string;
}

/**
 * Universal inline clickable link for any ERP document code (SO, PO/RFQ, WH Transfer, AR 131, AP 331, Journal, Cash).
 * Opens the full record detail drawer directly from anywhere in the ERP if the user's role has permission.
 */
export const ErpDocLink: React.FC<ErpDocLinkProps> = ({
  code,
  target,
  fallbackModule,
  label,
  className = '',
}) => {
  const display = (label || code || '').trim();
  if (!display) return null;
  return React.createElement(
    'button',
    {
      type: 'button',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        openErpRecordDirect({
          target,
          code: code || undefined,
          fallbackModule,
          label: display,
        });
      },
      title: `Bấm để mở trực tiếp chứng từ ${display}`,
      className: `inline-flex items-center gap-0.5 font-mono font-semibold text-indigo-700 hover:text-indigo-900 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer ${className}`,
    },
    React.createElement('span', null, display),
    React.createElement(ArrowUpRight, { className: 'h-3 w-3 opacity-70 shrink-0' })
  );
};
