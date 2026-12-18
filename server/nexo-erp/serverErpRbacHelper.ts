import type express from 'express';
import {
  COMPANY_DEMO_ACCOUNTS,
  findCompanyAccountByIdentifier,
  findCompanyAccountByRoleId,
} from '../../src/nexo-erp/data/erpCompanyOrgMatrix.ts';
import type {
  ErpProductMaster,
  ErpRolePermissionMatrix,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes.ts';
import type {
  FnbCourseId,
  FnbMenuItemPro,
  FnbModifierGroup,
  FnbStationId,
  PosChainProState,
} from '../../src/nexo-erp/types/posChainPro.ts';

export type ErpSetupAction =
  | 'edit_products'
  | 'delete_products'
  | 'edit_config'
  | 'delete_config';

export interface ServerSessionLike {
  payload: {
    userId?: string;
    sub?: string;
    username?: string;
    email?: string;
    fullName?: string;
    role: string;
    isSuperAdmin?: boolean;
  };
}

export interface ServerRbacPermissions {
  roleId: string;
  roleName: string;
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canEditSystemConfig: boolean;
  canDeleteSystemConfig: boolean;
}

const ACTION_LABELS_VI: Record<ErpSetupAction, string> = {
  edit_products: 'thêm / chỉnh sửa sản phẩm và kênh bán POS',
  delete_products: 'xóa sản phẩm khỏi danh mục',
  edit_config: 'thêm / chỉnh sửa cấu hình hệ thống',
  delete_config: 'xóa cấu hình hoặc khôi phục mặc định',
};

function deriveRoleEditDeleteDefaults(
  roleId: string,
  flags: {
    canManagePricing: boolean;
    canClosePeriod: boolean;
    canOverrideGuardrail: boolean;
    canEditProducts?: boolean;
    canDeleteProducts?: boolean;
    canEditSystemConfig?: boolean;
    canDeleteSystemConfig?: boolean;
  }
): {
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canEditSystemConfig: boolean;
  canDeleteSystemConfig: boolean;
} {
  const id = String(roleId || '').toLowerCase();
  const isExecutiveOrAdmin = [
    'ceo',
    'bod_member',
    'system_admin',
    'it_admin',
    'erp_admin',
    'coo',
  ].includes(id);

  const canEditProducts =
    typeof flags.canEditProducts === 'boolean'
      ? flags.canEditProducts
      : isExecutiveOrAdmin ||
        flags.canManagePricing ||
        flags.canOverrideGuardrail ||
        [
          'cmo',
          'cco',
          'sales_director',
          'supply_chain_director',
          'trade_marketing_manager',
          'brand_manager',
          'procurement_manager',
          'store_operations_manager',
          'fnb_operations_manager',
        ].includes(id);

  const canDeleteProducts =
    typeof flags.canDeleteProducts === 'boolean'
      ? flags.canDeleteProducts
      : isExecutiveOrAdmin ||
        flags.canOverrideGuardrail ||
        ['cfo', 'cco', 'sales_director', 'supply_chain_director'].includes(id);

  const canEditSystemConfig =
    typeof flags.canEditSystemConfig === 'boolean'
      ? flags.canEditSystemConfig
      : isExecutiveOrAdmin ||
        flags.canOverrideGuardrail ||
        flags.canClosePeriod ||
        ['cfo', 'hr_director', 'chief_accountant', 'supply_chain_director'].includes(id);

  const canDeleteSystemConfig =
    typeof flags.canDeleteSystemConfig === 'boolean'
      ? flags.canDeleteSystemConfig
      : isExecutiveOrAdmin || flags.canOverrideGuardrail;

  return {
    canEditProducts,
    canDeleteProducts,
    canEditSystemConfig,
    canDeleteSystemConfig,
  };
}

/**
 * Resolves the caller's authoritative server-side ERP RBAC permissions from
 * the verified session + live state.rolePermissions matrix.
 *
 * Security rule:
 * - Non-manager / non-super-admin sessions CANNOT escalate via X-Erp-Active-Role;
 *   their role is bound strictly to their authenticated email/username.
 * - Manager / Super-admin sessions may preview a lower role via X-Erp-Active-Role
 *   so RBAC role switching is genuinely enforced end-to-end on the server.
 */
export function resolveServerErpSetupRbac(
  req: express.Request,
  session: ServerSessionLike,
  state: Partial<ErpSuiteState> | null | undefined
): ServerRbacPermissions {
  const isBaseManager =
    session.payload.role === 'manager' || Boolean(session.payload.isSuperAdmin);

  const requestedHeaderRole = String(req.headers['x-erp-active-role'] || '')
    .trim()
    .toLowerCase();

  let resolvedRoleId: string | null = null;

  if (isBaseManager && requestedHeaderRole) {
    const matchedHeader = findCompanyAccountByRoleId(requestedHeaderRole);
    if (matchedHeader) {
      resolvedRoleId = matchedHeader.roleId;
    }
  }

  if (!resolvedRoleId) {
    const matchedMember =
      findCompanyAccountByIdentifier(session.payload.email) ||
      findCompanyAccountByIdentifier(session.payload.username);
    if (matchedMember) {
      resolvedRoleId = matchedMember.roleId;
    }
  }

  const fallbackSpec =
    findCompanyAccountByRoleId(resolvedRoleId) ||
    (isBaseManager
      ? COMPANY_DEMO_ACCOUNTS[0]
      : findCompanyAccountByRoleId('sales_executive') || COMPANY_DEMO_ACCOUNTS[COMPANY_DEMO_ACCOUNTS.length - 1]);

  const liveMatrix: ErpRolePermissionMatrix | undefined = (
    state?.rolePermissions || []
  ).find((r) => r.roleId === fallbackSpec.roleId);

  const canManagePricing = liveMatrix
    ? liveMatrix.canManagePricing
    : fallbackSpec.canManagePricing;
  const canClosePeriod = liveMatrix
    ? liveMatrix.canClosePeriod
    : fallbackSpec.canClosePeriod;
  const canOverrideGuardrail = liveMatrix
    ? liveMatrix.canOverrideGuardrail
    : fallbackSpec.canOverrideGuardrail;

  const derived = deriveRoleEditDeleteDefaults(fallbackSpec.roleId, {
    canManagePricing,
    canClosePeriod,
    canOverrideGuardrail,
    canEditProducts: liveMatrix?.canEditProducts,
    canDeleteProducts: liveMatrix?.canDeleteProducts,
    canEditSystemConfig: liveMatrix?.canEditSystemConfig,
    canDeleteSystemConfig: liveMatrix?.canDeleteSystemConfig,
  });

  return {
    roleId: fallbackSpec.roleId,
    roleName: liveMatrix?.roleName || fallbackSpec.titleVi,
    ...derived,
  };
}

export function requireErpSetupPermission<S extends ServerSessionLike>(
  req: express.Request,
  res: express.Response,
  requireMemberSession: (req: express.Request, res: express.Response) => S | null,
  state: Partial<ErpSuiteState> | null | undefined,
  action: ErpSetupAction
): { session: S; rbac: ServerRbacPermissions } | null {
  const session = requireMemberSession(req, res);
  if (!session) return null;

  const rbac = resolveServerErpSetupRbac(req, session, state);
  const allowed =
    action === 'edit_products'
      ? rbac.canEditProducts
      : action === 'delete_products'
        ? rbac.canDeleteProducts
        : action === 'edit_config'
          ? rbac.canEditSystemConfig
          : rbac.canDeleteSystemConfig;

  if (!allowed) {
    res.status(403).json({
      error: `Vai trò "${rbac.roleName}" không có quyền ${ACTION_LABELS_VI[action]}. Vui lòng liên hệ Giám đốc / Quản trị phân quyền để cấp quyền trong Ma trận RBAC.`,
    });
    return null;
  }

  return { session, rbac };
}

function parseModifiersToGroups(sku: string, rawText?: string): FnbModifierGroup[] {
  const text = String(rawText || '').trim();
  if (!text) {
    return [
      {
        id: `mod_ice_${sku}`,
        name: 'Mức đá / Đường',
        multiSelect: true,
        options: [
          { id: 'less_ice', label: 'Ít đá', extraVnd: 0 },
          { id: 'no_ice', label: 'Không đá', extraVnd: 0 },
          { id: 'less_sugar', label: 'Ít đường (50%)', extraVnd: 0 },
          { id: 'size_l', label: 'Size Lớn (L)', extraVnd: 10000 },
        ],
      },
    ];
  }

  const parts = text
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (parts.length === 0) return [];

  return [
    {
      id: `mod_custom_${sku}`,
      name: 'Tùy chọn / Topping',
      multiSelect: true,
      options: parts.map((part, idx) => {
        // Parse optional (+10000) or (+10k)
        const kMatch = part.match(/\(\s*\+?\s*(\d+)\s*k\s*\)/i);
        const vndMatch = part.match(/\(\s*\+?\s*(\d[\d.,]*)\s*(?:đ|d|vnd)?\s*\)/i);
        let extraVnd = 0;
        if (kMatch) {
          extraVnd = Number(kMatch[1]) * 1000;
        } else if (vndMatch) {
          extraVnd = Number(vndMatch[1].replace(/[.,]/g, '')) || 0;
        }
        return {
          id: `opt_${idx}_${sku}`,
          label: part,
          extraVnd: Math.max(0, Math.min(5_000_000, extraVnd)),
        };
      }),
    },
  ];
}

function mapProductToFnbMenuItem(
  p: ErpProductMaster,
  prev?: FnbMenuItemPro
): FnbMenuItemPro {
  const validCategories: FnbMenuItemPro['category'][] = [
    'Món chính',
    'Khai vị',
    'Đồ uống',
    'Tráng miệng',
    'Combo',
  ];
  const category: FnbMenuItemPro['category'] =
    p.posFnbCategory && validCategories.includes(p.posFnbCategory)
      ? p.posFnbCategory
      : p.category === 'fnb_fresh'
        ? 'Đồ uống'
        : p.category === 'retail_goods'
          ? 'Combo'
          : 'Đồ uống';

  const validStations: FnbStationId[] = ['bar', 'hot_kitchen', 'dessert'];
  const station: FnbStationId =
    p.posFnbStation && validStations.includes(p.posFnbStation)
      ? p.posFnbStation
      : category === 'Tráng miệng'
        ? 'dessert'
        : category === 'Món chính' || category === 'Khai vị'
          ? 'hot_kitchen'
          : 'bar';

  const defaultCourse: FnbCourseId =
    category === 'Tráng miệng'
      ? 'dessert'
      : category === 'Khai vị' || category === 'Đồ uống'
        ? 'appetizer'
        : 'main';

  const priceVnd =
    typeof p.posFnbPriceVnd === 'number' && p.posFnbPriceVnd > 0
      ? p.posFnbPriceVnd
      : p.baseListPriceVnd;

  const isLinked3 =
    Array.isArray(p.salesChannels) &&
    p.salesChannels.includes('erp_fmcg') &&
    p.salesChannels.includes('pos_fnb') &&
    p.salesChannels.includes('pos_retail');

  return {
    id: `fnb_sync_${p.id}`,
    sku: p.sku,
    name: isLinked3 ? `${p.name} [3 Kênh]` : p.name,
    category,
    station,
    defaultCourse,
    priceVnd: Math.round(Math.max(0, priceVnd)),
    cogsVnd: Math.round(Math.max(0, p.standardCostVnd || 0)),
    soldCount30d: prev?.soldCount30d ?? 0,
    prepMinutes: Math.max(1, Math.min(120, Math.round(p.posFnbPrepMinutes || 4))),
    is86d: prev?.is86d ?? false,
    modifierGroups: parseModifiersToGroups(p.sku, p.posFnbModifiersText),
  };
}

/**
 * Keeps POS F&B menu (`posChainProFile.fnbMenu`) synchronized with every active
 * product in `productCatalog` whose `salesChannels` includes `'pos_fnb'`.
 * Manual non-synced F&B menu entries (if any) are preserved untouched.
 */
export function syncProductsToPosFnbMenu(
  products: ErpProductMaster[],
  posChainProFile: string,
  readJsonFile: <T>(filePath: string, fallback: T) => T,
  writeJsonFile: <T>(filePath: string, data: T) => void
): number {
  const raw = readJsonFile<Partial<PosChainProState> | null>(posChainProFile, null);
  if (!raw || typeof raw !== 'object') return 0;

  const prevMenu: FnbMenuItemPro[] = Array.isArray(raw.fnbMenu) ? raw.fnbMenu : [];
  const prevSyncedById = new Map<string, FnbMenuItemPro>();
  const manualEntries: FnbMenuItemPro[] = [];
  for (const item of prevMenu) {
    if (String(item.id || '').startsWith('fnb_sync_')) {
      prevSyncedById.set(item.id, item);
    } else {
      manualEntries.push(item);
    }
  }

  const syncedEntries: FnbMenuItemPro[] = [];
  for (const prod of products) {
    if (!prod.active) continue;
    const channels = Array.isArray(prod.salesChannels) ? prod.salesChannels : [];
    if (!channels.includes('pos_fnb')) continue;
    const syncId = `fnb_sync_${prod.id}`;
    syncedEntries.push(mapProductToFnbMenuItem(prod, prevSyncedById.get(syncId)));
  }

  const nextMenu = [...syncedEntries, ...manualEntries];
  writeJsonFile(posChainProFile, {
    ...raw,
    fnbMenu: nextMenu,
    updatedAt: new Date().toISOString(),
  });
  return syncedEntries.length;
}
