import type {
  ErpProductMaster,
  ErpRbacResourceKey,
  ErpResourceCrudAction,
  ErpResourceCrudPerm,
  ErpRolePermissionMatrix,
} from '../types/erpTypes';

export interface ErpRbacResourceMeta {
  key: ErpRbacResourceKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const ERP_RBAC_RESOURCES: ErpRbacResourceMeta[] = [
  {
    key: 'products',
    label: 'Sản phẩm & Danh mục Đa kênh',
    shortLabel: 'Sản phẩm',
    description: 'Xem, tạo mới, sửa giá/kênh bán, nhập Excel và xóa SKU sản phẩm.',
  },
  {
    key: 'branches',
    label: 'Chi nhánh, Cửa hàng & Kho vận',
    shortLabel: 'Chi nhánh & Kho',
    description: 'Quản lý danh sách chi nhánh, MST, địa điểm kinh doanh, kho mặc định và luồng kho.',
  },
  {
    key: 'attendance',
    label: 'Chấm công, Ca làm & Nghỉ phép',
    shortLabel: 'Chấm công & HR',
    description: 'Quản lý lịch ca, đơn nghỉ phép, hồ sơ nhân sự và duyệt chấm công.',
  },
  {
    key: 'channels_pricing',
    label: 'Kênh bán hàng & Bảng giá',
    shortLabel: 'Kênh & Giá',
    description: 'Thiết lập kênh bán hàng, chiết khấu, sàn biên lợi nhuận và bảng giá.',
  },
  {
    key: 'system_config',
    label: 'Cấu hình Hệ thống & Phân quyền',
    shortLabel: 'Cấu hình HT',
    description: 'Ma trận phân quyền RBAC, khóa sổ kế toán, ngưỡng rủi ro và quy trình duyệt.',
  },
  {
    key: 'app_store',
    label: 'Kho Ứng dụng (App Store)',
    shortLabel: 'Kho Ứng dụng',
    description: 'Cài đặt, bật/tắt các phân hệ ERP và chọn gói cấu hình theo ngành.',
  },
];

export const ERP_CRUD_ACTIONS: Array<{ key: ErpResourceCrudAction; label: string; shortLabel: string }> = [
  { key: 'view', label: 'Xem', shortLabel: 'Xem' },
  { key: 'create', label: 'Thêm', shortLabel: 'Thêm' },
  { key: 'edit', label: 'Sửa', shortLabel: 'Sửa' },
  { key: 'delete', label: 'Xóa', shortLabel: 'Xóa' },
];

const FULL_CRUD: ErpResourceCrudPerm = { view: true, create: true, edit: true, delete: true };
const VIEW_CREATE_EDIT: ErpResourceCrudPerm = { view: true, create: true, edit: true, delete: false };
const VIEW_CREATE: ErpResourceCrudPerm = { view: true, create: true, edit: false, delete: false };
const VIEW_ONLY: ErpResourceCrudPerm = { view: true, create: false, edit: false, delete: false };

const SUPER_ADMIN_ROLES = new Set(['ceo', 'system_admin', 'it_admin', 'cfo', 'coo', 'bod_admin']);
const PRODUCT_MANAGER_ROLES = new Set([
  'cco',
  'sales_director',
  'scm_director',
  'warehouse_manager',
  'purchasing_manager',
  'pricing_manager',
  'brand_manager',
  'retail_ops_manager',
  'fnb_ops_manager',
]);
const BRANCH_MANAGER_ROLES = new Set([
  'scm_director',
  'warehouse_manager',
  'retail_ops_manager',
  'fnb_ops_manager',
  'branch_manager',
  'store_manager',
  'area_manager',
]);
const HR_MANAGER_ROLES = new Set(['hr_director', 'hr_manager', 'hr_cb', 'admin_manager', 'branch_manager', 'store_manager']);

export function getDefaultResourcePermissionsForRole(
  role: Pick<
    ErpRolePermissionMatrix,
    | 'roleId'
    | 'departmentId'
    | 'canApproveOrders'
    | 'canClosePeriod'
    | 'canManagePricing'
    | 'canOverrideGuardrail'
    | 'allowedModules'
  >
): Record<ErpRbacResourceKey, ErpResourceCrudPerm> {
  const id = (role.roleId || '').toLowerCase();
  const isAllModules = Array.isArray(role.allowedModules) && (role.allowedModules as string[]).includes('ALL');

  if (SUPER_ADMIN_ROLES.has(id) || (isAllModules && role.canOverrideGuardrail && role.canClosePeriod)) {
    return {
      products: { ...FULL_CRUD },
      branches: { ...FULL_CRUD },
      attendance: { ...FULL_CRUD },
      channels_pricing: { ...FULL_CRUD },
      system_config: { ...FULL_CRUD },
      app_store: { ...FULL_CRUD },
    };
  }

  const isDeptManager =
    role.canApproveOrders ||
    id.includes('director') ||
    id.includes('manager') ||
    id.includes('head') ||
    id.includes('lead');

  return {
    products: PRODUCT_MANAGER_ROLES.has(id)
      ? { ...FULL_CRUD }
      : role.canManagePricing || isDeptManager
        ? { ...VIEW_CREATE_EDIT }
        : { ...VIEW_ONLY },
    branches: BRANCH_MANAGER_ROLES.has(id)
      ? { ...FULL_CRUD }
      : isDeptManager
        ? { ...VIEW_CREATE_EDIT }
        : { ...VIEW_ONLY },
    attendance: HR_MANAGER_ROLES.has(id) || role.departmentId === 'hr_admin'
      ? { ...FULL_CRUD }
      : isDeptManager
        ? { ...VIEW_CREATE_EDIT }
        : { ...VIEW_CREATE },
    channels_pricing: role.canManagePricing
      ? { ...FULL_CRUD }
      : isDeptManager
        ? { ...VIEW_CREATE_EDIT }
        : { ...VIEW_ONLY },
    system_config: role.canOverrideGuardrail || role.canClosePeriod
      ? { ...VIEW_CREATE_EDIT }
      : { ...VIEW_ONLY },
    app_store: role.canOverrideGuardrail
      ? { ...FULL_CRUD }
      : { ...VIEW_ONLY },
  };
}

export function resolveResourcePermissions(
  role: Pick<
    ErpRolePermissionMatrix,
    | 'roleId'
    | 'departmentId'
    | 'canApproveOrders'
    | 'canClosePeriod'
    | 'canManagePricing'
    | 'canOverrideGuardrail'
    | 'allowedModules'
    | 'resourcePermissions'
  > | null | undefined
): Record<ErpRbacResourceKey, ErpResourceCrudPerm> {
  if (!role) {
    return {
      products: { ...FULL_CRUD },
      branches: { ...FULL_CRUD },
      attendance: { ...FULL_CRUD },
      channels_pricing: { ...FULL_CRUD },
      system_config: { ...FULL_CRUD },
      app_store: { ...FULL_CRUD },
    };
  }
  const base = getDefaultResourcePermissionsForRole(role);
  const overrides = role.resourcePermissions || {};
  const merged = { ...base };
  for (const res of ERP_RBAC_RESOURCES) {
    const ov = overrides[res.key];
    if (ov) {
      merged[res.key] = {
        view: typeof ov.view === 'boolean' ? ov.view : base[res.key].view,
        create: typeof ov.create === 'boolean' ? ov.create : base[res.key].create,
        edit: typeof ov.edit === 'boolean' ? ov.edit : base[res.key].edit,
        delete: typeof ov.delete === 'boolean' ? ov.delete : base[res.key].delete,
      };
    }
  }
  return merged;
}

export function hasResourcePermission(
  role: Pick<
    ErpRolePermissionMatrix,
    | 'roleId'
    | 'departmentId'
    | 'canApproveOrders'
    | 'canClosePeriod'
    | 'canManagePricing'
    | 'canOverrideGuardrail'
    | 'allowedModules'
    | 'resourcePermissions'
  > | null | undefined,
  resource: ErpRbacResourceKey,
  action: ErpResourceCrudAction
): boolean {
  const perms = resolveResourcePermissions(role);
  return Boolean(perms[resource]?.[action]);
}

export interface NormalizedProductSalesChannels {
  erpFmcg: boolean;
  posFnb: boolean;
  posRetail: boolean;
}

export function normalizeProductSalesChannels(
  prod: Pick<ErpProductMaster, 'salesChannels' | 'category' | 'productType'>
): NormalizedProductSalesChannels {
  if (Array.isArray(prod.salesChannels)) {
    return {
      erpFmcg: prod.salesChannels.includes('erp_fmcg') || prod.salesChannels.length === 0,
      posFnb: prod.salesChannels.includes('pos_fnb'),
      posRetail: prod.salesChannels.includes('pos_retail'),
    };
  }
  if (prod.salesChannels && typeof prod.salesChannels === 'object') {
    const sc = prod.salesChannels as unknown as Record<string, unknown>;
    return {
      erpFmcg: Boolean(sc.erpFmcg),
      posFnb: Boolean(sc.posFnb),
      posRetail: Boolean(sc.posRetail),
    };
  }
  // Smart defaults for legacy items without explicit salesChannels configured yet
  const isFnb = prod.category === 'fnb_fresh' || prod.category === 'fmcg_beverage';
  const isService = prod.productType === 'service';
  return {
    erpFmcg: true,
    posFnb: isFnb,
    posRetail: !isService,
  };
}
