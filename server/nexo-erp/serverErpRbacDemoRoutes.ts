import crypto from 'node:crypto';
import type express from 'express';
import type { ErpRolePermissionMatrix, ErpSuiteState } from '../../src/nexo-erp/types/erpTypes.ts';
import {
  buildDefaultEnterpriseRoleMatrix,
  COMPANY_DEMO_ACCOUNTS,
  findCompanyAccountByIdentifier,
  findCompanyAccountByRoleId,
  type CompanyAccountRoleSpec,
} from '../../src/nexo-erp/data/erpCompanyOrgMatrix.ts';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.ts';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.ts';
import { hydrateWmsAcctProState } from './serverErpWmsAcctProRoutes.ts';
import { hydrateCatalogPricingState } from './serverErpCatalogPricingRoutes.ts';
import { hydrateEnterpriseState } from './serverErpEnterpriseRoutes.ts';
import { hydrateDeliveryOpsState } from './serverErpDeliveryOpsRoutes.ts';
import { hydrateHrProfilesState } from './serverErpHrProfileRoutes.ts';

export interface StoredMemberLike {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'manager' | 'staff';
  isSuperAdmin?: boolean;
  squadCode: string;
  active: boolean;
  language: 'vi' | 'en';
  theme: 'light' | 'dark';
  voiceReminderEnabled: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface ErpRbacSessionLike {
  payload: {
    userId?: string;
    username?: string;
    email?: string;
    fullName?: string;
    role: string;
  };
}

export interface ErpRbacDemoDeps {
  erpSuiteStateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireMemberSession: (req: express.Request, res: express.Response) => ErpRbacSessionLike | null;
  requireManagerSession: (req: express.Request, res: express.Response) => ErpRbacSessionLike | null;
  readMembers: () => StoredMemberLike[];
  writeMembers: (items: StoredMemberLike[]) => void;
  hashMemberPassword: (password: string) => { salt: string; hash: string };
}

function specToRoleMatrix(acc: CompanyAccountRoleSpec): ErpRolePermissionMatrix {
  return {
    roleId: acc.roleId,
    roleName: acc.titleVi,
    description: acc.description,
    departmentId: acc.departmentId,
    departmentName: acc.departmentName,
    approvalLimitVnd: acc.approvalLimitVnd,
    canViewCostAndMargin: acc.canViewCostAndMargin,
    canApproveOrders: acc.canApproveOrders,
    canClosePeriod: acc.canClosePeriod,
    canExportExcel: acc.canExportExcel,
    canManagePricing: acc.canManagePricing,
    canRecallLots: acc.canRecallLots,
    canOverrideGuardrail: acc.canOverrideGuardrail,
    canIssueVatInvoice: acc.canIssueVatInvoice,
    allowedModules: acc.allowedModules,
    allowedBranchScope: acc.allowedBranchScope,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Resolves the effective RBAC matrix row for the current authenticated request.
 * Security rule: `X-Erp-Active-Role` header is ONLY honored when the verified session is a Manager.
 */
export function resolveRequestEffectiveRole(
  req: express.Request,
  session: ErpRbacSessionLike,
  state: ErpSuiteState
): ErpRolePermissionMatrix | null {
  const matrix = state.rolePermissions || [];
  const rawHeader = String(req.headers['x-erp-active-role'] || '').trim();

  if (session.payload.role === 'manager' && rawHeader) {
    const fromState = matrix.find((r) => r.roleId === rawHeader);
    if (fromState) return fromState;
    const acc = findCompanyAccountByRoleId(rawHeader);
    if (acc) return specToRoleMatrix(acc);
  }

  const ident = session.payload.email || session.payload.username || '';
  const acc = findCompanyAccountByIdentifier(ident);
  if (acc) {
    const fromState = matrix.find((r) => r.roleId === acc.roleId);
    if (fromState) return fromState;
    return specToRoleMatrix(acc);
  }

  if (session.payload.role === 'manager') {
    return null;
  }

  return {
    roleId: 'staff_default',
    roleName: 'Nhân viên tiêu chuẩn',
    description: 'Quyền nhân viên tác nghiệp mặc định',
    canViewCostAndMargin: false,
    canApproveOrders: false,
    canClosePeriod: false,
    canExportExcel: true,
    canManagePricing: false,
    canRecallLots: false,
    canOverrideGuardrail: false,
    canIssueVatInvoice: false,
    allowedModules: ['ALL'],
    allowedBranchScope: 'ASSIGNED',
    updatedAt: new Date().toISOString(),
  };
}

export function enforceErpRoleFlag(
  req: express.Request,
  res: express.Response,
  session: ErpRbacSessionLike,
  state: ErpSuiteState,
  flag: keyof Pick<
    ErpRolePermissionMatrix,
    | 'canViewCostAndMargin'
    | 'canApproveOrders'
    | 'canClosePeriod'
    | 'canExportExcel'
    | 'canManagePricing'
    | 'canRecallLots'
    | 'canOverrideGuardrail'
    | 'canIssueVatInvoice'
  >,
  actionLabel: string
): boolean {
  const effective = resolveRequestEffectiveRole(req, session, state);
  if (!effective) return true;
  if (!effective[flag]) {
    res.status(403).json({
      error: `Vai trò "${effective.roleName}" không được cấp quyền "${actionLabel}" theo Ma trận Phân quyền RBAC.`,
      rbacDenied: true,
      roleId: effective.roleId,
      roleName: effective.roleName,
    });
    return false;
  }
  return true;
}

/**
 * Returns a non-mutating view of ErpSuiteState where sensitive cost & margin fields are masked
 * whenever the effective role does not have `canViewCostAndMargin`.
 */
export function maskStateByRbac(
  state: ErpSuiteState,
  effectiveRole: ErpRolePermissionMatrix | null
): ErpSuiteState {
  if (!effectiveRole || effectiveRole.canViewCostAndMargin) {
    return { ...state, rbacCostMasked: false };
  }
  return {
    ...state,
    rbacCostMasked: true,
    productCatalog: (state.productCatalog || []).map((p) => ({
      ...p,
      standardCostVnd: 0,
    })),
    stockLots: (state.stockLots || []).map((l) => ({
      ...l,
      unitCostVnd: 0,
    })),
    boms: (state.boms || []).map((b) => ({
      ...b,
      laborCostPerUnitVnd: 0,
      overheadCostPerUnitVnd: 0,
      materials: (b.materials || []).map((m) => ({ ...m, unitCostVnd: 0 })),
    })),
  };
}

export function registerErpRbacDemoRoutes(app: express.Express, deps: ErpRbacDemoDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateHrProfilesState(
      hydrateDeliveryOpsState(
        hydrateEnterpriseState(
          hydrateCatalogPricingState(
            hydrateWmsAcctProState(hydrateProcSalesProState(hydrateSupplyChainState(raw as ErpSuiteState)))
          )
        )
      )
    );
  };

  app.get('/api/erp/enterprise/rbac/company-accounts', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const members = deps.readMembers();
    const memberByEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
    const memberByUsername = new Map(members.map((m) => [m.username.toLowerCase(), m]));

    const accounts = COMPANY_DEMO_ACCOUNTS.map((acc) => {
      const m =
        memberByEmail.get(acc.email.toLowerCase()) ||
        memberByUsername.get(acc.username.toLowerCase());
      return {
        ...acc,
        provisioned: Boolean(m && m.active),
        memberId: m?.id || null,
      };
    });

    const effectiveRole = resolveRequestEffectiveRole(req, session, state);
    res.json({
      ok: true,
      totalCompanyAccounts: accounts.length,
      provisionedCount: accounts.filter((a) => a.provisioned).length,
      accounts,
      effectiveRole,
      stateVersion: state.stateVersion || 1,
    });
  });

  app.post('/api/erp/enterprise/rbac/seed-company-org', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const resetDefaults = Boolean(req.body?.resetDefaults);
    const now = new Date().toISOString();

    const members = deps.readMembers();
    const existingByUsername = new Map(members.map((m) => [m.username.toLowerCase(), m]));
    const existingByEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
    let createdCount = 0;
    let updatedCount = 0;

    for (const acc of COMPANY_DEMO_ACCOUNTS) {
      const existing =
        existingByEmail.get(acc.email.toLowerCase()) ||
        existingByUsername.get(acc.username.toLowerCase());
      const memberRole: 'manager' | 'staff' = acc.memberRole === 'manager' ? 'manager' : 'staff';

      if (existing) {
        existing.fullName = acc.fullName;
        existing.role = memberRole;
        existing.squadCode = acc.departmentId.toUpperCase();
        existing.active = true;
        existing.updatedAt = now;
        updatedCount++;
      } else {
        const seedPassword =
          String(process.env.ROAR_ERP_DEMO_PASSWORD || '').trim() ||
          crypto.randomBytes(18).toString('base64url');
        const { salt, hash } = deps.hashMemberPassword(seedPassword);
        const rec: StoredMemberLike = {
          id: `mem_${acc.employeeCode.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          username: acc.username,
          fullName: acc.fullName,
          email: acc.email,
          phone: acc.phone,
          role: memberRole,
          isSuperAdmin: Boolean(acc.isSuperAdmin),
          squadCode: acc.departmentId.toUpperCase(),
          active: true,
          language: 'vi',
          theme: 'light',
          voiceReminderEnabled: false,
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: now,
          updatedAt: now,
        };
        members.push(rec);
        createdCount++;
      }
    }
    deps.writeMembers(members);

    const state = readFullState();
    const default34 = buildDefaultEnterpriseRoleMatrix();
    const existingMap = new Map((state.rolePermissions || []).map((r) => [r.roleId, r]));
    const merged: ErpRolePermissionMatrix[] = default34.map((def) => {
      const prev = existingMap.get(def.roleId);
      if (prev && !resetDefaults) {
        return {
          ...def,
          ...prev,
          departmentId: def.departmentId,
          departmentName: def.departmentName,
          approvalLimitVnd: def.approvalLimitVnd,
          allowedModules: prev.allowedModules || def.allowedModules,
        };
      }
      return def;
    });
    for (const r of state.rolePermissions || []) {
      if (!merged.some((m) => m.roleId === r.roleId)) {
        merged.push(r);
      }
    }

    state.rolePermissions = merged;
    state.stateVersion = (state.stateVersion || 1) + 1;
    state.auditDiffLogs = [
      {
        id: `aud_${Date.now().toString(36)}`,
        timestamp: now,
        actorName: session.payload.fullName || 'Quản trị Hệ thống',
        module: 'enterprise_suite' as const,
        recordCode: 'ORG-34-ROLES',
        action: 'seed_company_org',
        field: 'companyDemoAccounts',
        oldValue: `${updatedCount} tài khoản có sẵn`,
        newValue: `Đồng bộ đủ ${COMPANY_DEMO_ACCOUNTS.length} tài khoản (tạo mới ${createdCount}) & ${merged.length} vai trò RBAC`,
        severity: 'warning' as const,
      },
      ...(state.auditDiffLogs || []),
    ].slice(0, 300);

    deps.writeJsonFile(deps.erpSuiteStateFile, state);

    res.json({
      ok: true,
      createdCount,
      updatedCount,
      totalCompanyAccounts: COMPANY_DEMO_ACCOUNTS.length,
      totalRolesCount: merged.length,
      state,
    });
  });
}
