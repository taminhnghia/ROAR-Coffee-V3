import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Coffee,
  CreditCard,
  Download,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Link2,
  Lock,
  MapPin,
  Navigation,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  Users,
  Wallet,
  Warehouse,
  X,
} from 'lucide-react';
import {
  COMPANY_DEMO_ACCOUNTS,
  COMPANY_DEPARTMENTS,
} from '../../data/erpCompanyOrgMatrix';
import type {
  ErpBusinessBranch,
  ErpBusinessBranchType,
  ErpCashVault,
  ErpEmployeeProfile,
  ErpMasterSetupVariables,
  ErpModuleSetupBinding,
  ErpProductMaster,
  ErpProductSalesChannel,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseLocation,
  ErpWarehouseTier,
} from '../../types/erpTypes';
import type { EffectiveErpRbac } from '../../utils/erpRbacContext';
import {
  getDefaultCompanyLogoDataUri,
  resolveCompanyVariables,
  WAREHOUSE_TIER_LABELS,
} from '../../utils/erpCorporateReportExport';
import {
  downloadProductStandardTemplate,
  exportProductsToStandardExcel,
  parseProductsFromStandardExcel,
  type ProductExcelParseResult,
} from '../../utils/erpProductExcelUtils';
import { memberAuthFetch } from '../../utils/memberAuth';
import {
  computeProductAcronym,
  normalizeVietnameseSearch,
} from './ErpSmartProductPicker';
import { ErpEmployeeLink } from './ErpEmployeeLink';

export type MasterSetupTabId =
  | 'variables'
  | 'branches'
  | 'warehouses'
  | 'products'
  | 'employees'
  | 'cash'
  | 'bank'
  | 'bindings';

export const BUSINESS_BRANCH_TYPE_LABELS: Record<ErpBusinessBranchType, string> = {
  headquarters: 'Trụ sở chính (HQ)',
  regional_branch: 'Chi nhánh Khu vực',
  sales_office: 'Văn phòng Kinh doanh / VPĐD',
  retail_store: 'Cửa hàng Bán lẻ / Quán Cà phê',
  showroom_flagship: 'Showroom / Flagship Store',
  roastery_factory: 'Nhà máy / Xưởng Rang xay',
  distribution_station: 'Trạm Phân phối / Điểm trung chuyển',
  franchise_outlet: 'Điểm Nhượng quyền (Franchise)',
};

interface ErpMasterSetupPanelProps {
  state: ErpSuiteState | null;
  isManager: boolean;
  rbac?: EffectiveErpRbac;
  onStateUpdated: (next: ErpSuiteState) => void;
  initialTab?: MasterSetupTabId;
  onOpenModule?: (moduleId: ErpSubModuleId) => void;
}

const WAREHOUSE_TIER_META: Record<
  ErpWarehouseTier,
  {
    level: number;
    shortLabel: string;
    title: string;
    description: string;
    badgeColor: string;
    allowedParents: ErpWarehouseTier[];
  }
> = {
  central_hub: {
    level: 1,
    shortLabel: 'Cấp 1 · Kho Trung tâm',
    title: 'Kho Trung tâm (Central Hub)',
    description: 'Kho tổng lưu trữ hàng nhập khẩu, rang xay & cấp phát xuống kho điều phối.',
    badgeColor: 'text-emerald-700 dark:text-emerald-400',
    allowedParents: [],
  },
  dispatch_hub: {
    level: 2,
    shortLabel: 'Cấp 2 · Kho Điều phối',
    title: 'Kho Điều phối (Dispatch Hub)',
    description: 'Trung tâm chia chọn vùng/miền, điều hàng tự động từ Kho Trung tâm.',
    badgeColor: 'text-sky-700 dark:text-sky-400',
    allowedParents: ['central_hub'],
  },
  distribution_wh: {
    level: 3,
    shortLabel: 'Cấp 3 · Kho Phân phối',
    title: 'Kho Phân phối (Distribution WH)',
    description: 'Kho chi nhánh / cửa hàng / tuyến giao hàng trực tiếp cho khách B2B & bán lẻ.',
    badgeColor: 'text-amber-700 dark:text-amber-400',
    allowedParents: ['dispatch_hub', 'central_hub'],
  },
  dropshipping_hub: {
    level: 4,
    shortLabel: 'Cấp 4 · Hub Dropshipping',
    title: 'Hub Dropshipping (Đối tác / CTV)',
    description: 'Kho ký gửi / đối tác TMĐT / Hub Dropshipping xuất thẳng cho người tiêu dùng cuối.',
    badgeColor: 'text-purple-700 dark:text-purple-400',
    allowedParents: ['distribution_wh', 'dispatch_hub', 'central_hub'],
  },
};

const CONFIGURABLE_MODULES: Array<{
  id: ErpSubModuleId;
  label: string;
  group: string;
  defaultPrefix: string;
}> = [
  { id: 'sales_fmcg', label: 'Bán hàng SO & B2B', group: 'Kinh doanh', defaultPrefix: 'SO-' },
  { id: 'procurement_rfq', label: 'Mua hàng PO & NCC', group: 'Chuỗi cung ứng', defaultPrefix: 'PO-' },
  { id: 'warehouse_wms', label: 'Kho WMS & Lô FEFO', group: 'Kho vận', defaultPrefix: 'NK-' },
  { id: 'cash_treasury', label: 'Két quỹ 111 & COD', group: 'Tài chính', defaultPrefix: 'PT-' },
  { id: 'accounting_gl', label: 'Kế toán Tổng hợp GL', group: 'Kế toán', defaultPrefix: 'GL-' },
  { id: 'hrm_suite', label: 'Nhân sự & Lương HRM', group: 'Nhân sự', defaultPrefix: 'HR-' },
  { id: 'dms_franchise', label: 'DMS Tuyến & Nhượng quyền', group: 'Kinh doanh', defaultPrefix: 'DMS-' },
  { id: 'fleet', label: 'Đội xe & Giao vận', group: 'Vận tải', defaultPrefix: 'DO-' },
  { id: 'mrp_qc', label: 'Sản xuất Rang xay MRP', group: 'Sản xuất', defaultPrefix: 'MO-' },
  { id: 'retail_loyalty', label: 'Bán lẻ POS & Khuyến mãi', group: 'Cửa hàng', defaultPrefix: 'POS-' },
  { id: 'pos_restaurant', label: 'POS Cửa hàng F&B', group: 'Cửa hàng', defaultPrefix: 'FNB-' },
  { id: 'chain_ops', label: 'Chuỗi F&B & KDS', group: 'Cửa hàng', defaultPrefix: 'KDS-' },
  { id: 'omnichannel_tax', label: 'Đa kênh & Dropshipping / VAT', group: 'Thương mại điện tử', defaultPrefix: 'OMNI-' },
  { id: 'store_ops', label: 'Kiểm kê & SOP Kho', group: 'Kho vận', defaultPrefix: 'KK-' },
  { id: 'chain_finance', label: 'P&L Hợp nhất Chuỗi', group: 'Tài chính', defaultPrefix: 'PNL-' },
  { id: 'power_governance', label: 'Khóa sổ & Kiểm toán', group: 'Kế toán', defaultPrefix: 'CLS-' },
  { id: 'enterprise_suite', label: 'Điều hành 360° Ban Lãnh đạo', group: 'Ban Lãnh đạo', defaultPrefix: 'EXEC-' },
  { id: 'marketing_campaigns', label: 'Chiến dịch & Ngân sách MKT', group: 'Marketing', defaultPrefix: 'MKT-' },
  { id: 'marketing_trade_promo', label: 'Trade MKT, Voucher & POSM', group: 'Marketing', defaultPrefix: 'TRD-' },
  { id: 'marketing_content_social', label: 'Content, Brand & Livestream', group: 'Marketing', defaultPrefix: 'CNT-' },
  { id: 'marketing_crm_leads', label: 'CRM Lead, Affiliate & Dropship', group: 'Marketing', defaultPrefix: 'CRM-' },
];

const fmtVnd = (n: number | undefined): string =>
  `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} đ`;

export const ErpMasterSetupPanel: React.FC<ErpMasterSetupPanelProps> = ({
  state,
  isManager,
  rbac,
  onStateUpdated,
  initialTab,
  onOpenModule,
}) => {
  const canEditProducts = rbac ? rbac.canEditProducts : isManager;
  const canDeleteProducts = rbac ? rbac.canDeleteProducts : isManager;
  const canEditSystemConfig = rbac ? rbac.canEditSystemConfig : isManager;
  const canDeleteSystemConfig = rbac ? rbac.canDeleteSystemConfig : isManager;
  const canExportExcel = rbac ? rbac.canExportExcel : true;
  const activeRoleLabel = rbac?.roleName || (isManager ? 'Quản trị Hệ thống' : 'Nhân viên');

  const [activeTab, setActiveTab] = useState<MasterSetupTabId>(initialTab || 'variables');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [resetConfirmMode, setResetConfirmMode] = useState<'none' | 'keep_setup' | 'wipe_all'>('none');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Editing IDs for all Master Setup tabs
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [editingCashId, setEditingCashId] = useState<string | null>(null);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);

  // Products multi-channel filter, bulk selection & Excel import state
  const [productSearch, setProductSearch] = useState('');
  const [productChannelFilter, setProductChannelFilter] = useState<
    'all' | 'linked_3' | 'pos_fnb' | 'pos_retail' | 'erp_fmcg'
  >('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [excelImportPreview, setExcelImportPreview] = useState<ProductExcelParseResult | null>(null);
  const [excelFileName, setExcelFileName] = useState<string>('');
  const excelFileRef = useRef<HTMLInputElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const companyVars = useMemo(() => resolveCompanyVariables(state), [state]);
  const branches = state?.businessBranches || [];
  const warehouses = state?.warehouses || [];
  const products = state?.productCatalog || [];
  const stockLots = state?.stockLots || [];
  const employees = state?.employeeProfiles || [];
  const cashAccounts = useMemo(
    () => (state?.cashVaults || []).filter((v) => v.accountCode === '111'),
    [state?.cashVaults]
  );
  const bankAccounts = useMemo(
    () => (state?.cashVaults || []).filter((v) => v.accountCode === '112'),
    [state?.cashVaults]
  );
  const moduleBindings = state?.masterSetup?.moduleBindings || {};

  // ---- Tab 1: Variables Form State ----
  const [varsForm, setVarsForm] = useState<ErpMasterSetupVariables>(companyVars);
  useEffect(() => {
    setVarsForm(companyVars);
  }, [companyVars]);

  // ---- Tab 1B: Branches & Business Locations Form State ----
  const emptyBranchForm = {
    code: '',
    name: '',
    branchType: 'regional_branch' as ErpBusinessBranchType,
    parentBranchId: '',
    region: 'Miền Nam',
    province: 'TP. Hồ Chí Minh',
    address: '',
    taxSubCode: '',
    businessLicenseNo: '',
    phone: '',
    email: '',
    managerName: '',
    linkedWarehouseId: '',
    linkedCashVaultId: '',
    linkedBankVaultId: '',
    latitude: '',
    longitude: '',
    geofenceRadiusMeters: '150',
    operatingHours: '08:00 - 17:30',
    status: 'active' as ErpBusinessBranch['status'],
    syncAttendanceLocation: true,
    note: '',
  };
  const [branchForm, setBranchForm] = useState(emptyBranchForm);
  const [locatingBranchGps, setLocatingBranchGps] = useState(false);

  // ---- Tab 2: Warehouse Form State ----
  const emptyWhForm = {
    code: '',
    name: '',
    tier: 'central_hub' as ErpWarehouseTier,
    parentWarehouseId: '',
    region: 'Miền Nam',
    address: '',
    managerName: '',
    managerPhone: '',
    capacityUnits: '10000',
    autoReplenishFromParent: true,
    dropshipPartnerName: '',
  };
  const [whForm, setWhForm] = useState(emptyWhForm);

  // ---- Tab 3: Product Form State (with Multi-Channel POS FnB / POS Retail / ERP B2B) ----
  const createEmptyPrdForm = () => ({
    sku: '',
    barcode: '',
    name: '',
    brand: companyVars.companyShortName || 'ROAR COFFEE®',
    catalogGroup: 'Sản phẩm chính',
    category: 'fmcg_dry' as ErpProductMaster['category'],
    unit: 'Gói',
    standardCostVnd: '0',
    baseListPriceVnd: '0',
    defaultVatPct: String(companyVars.defaultVatPct ?? 8),
    minStockQty: String(companyVars.defaultMinStockQty ?? 10),
    shelfLifeDays: '365',
    openingQty: '0',
    warehouseId: '',
    description: '',
    active: true,
    salesChannels: ['erp_fmcg'] as ErpProductSalesChannel[],
    posFnbPriceVnd: '',
    posFnbCategory: 'Đồ uống' as NonNullable<ErpProductMaster['posFnbCategory']>,
    posFnbStation: 'bar' as NonNullable<ErpProductMaster['posFnbStation']>,
    posFnbPrepMinutes: '4',
    posFnbModifiersText: '',
    posRetailPriceVnd: '',
    posRetailCategory: '',
    posRetailShelfTag: '',
  });
  const [prdForm, setPrdForm] = useState(createEmptyPrdForm);

  // ---- Tab 4: Employee Form State ----
  const emptyEmpForm = {
    employeeCode: '',
    fullName: '',
    workEmail: '',
    workPhone: '',
    departmentId: (COMPANY_DEPARTMENTS[0]?.id || 'sales') as string,
    jobTitle: '',
    rbacRoleId: 'sales_executive',
    workLocation: 'Trụ sở chính',
    baseSalaryVnd: '0',
    bankName: '',
    bankAccountNo: '',
    loginPassword: '',
    memberRole: 'staff' as 'staff' | 'manager',
  };
  const [empForm, setEmpForm] = useState(emptyEmpForm);

  // ---- Tab 5: Cash Account (111) Form State ----
  const emptyCashForm = {
    code: '',
    name: '',
    branchType: 'hq_safe' as 'hq_safe' | 'retail_drawer' | 'fnb_drawer',
    warehouseId: '',
    custodianName: '',
    openingBalanceVnd: '0',
    floatLimitVnd: '0',
  };
  const [cashForm, setCashForm] = useState(emptyCashForm);

  // ---- Tab 6: Bank Account (112) Form State ----
  const emptyBankForm = {
    code: '',
    name: '',
    bankName: '',
    bankAccountNo: '',
    bankAccountHolder: '',
    bankBranch: '',
    openingBalanceVnd: '0',
    vietQrEnabled: true,
  };
  const [bankForm, setBankForm] = useState(emptyBankForm);

  // ---- Tab 7: Selected Module Binding Editor ----
  const [selectedBindingModule, setSelectedBindingModule] = useState<ErpSubModuleId>('sales_fmcg');
  const currentBinding: Partial<ErpModuleSetupBinding> =
    moduleBindings[selectedBindingModule] || {};
  const [bindingDraft, setBindingDraft] = useState({
    enabled: true,
    defaultBranchId: '',
    defaultWarehouseId: '',
    secondaryWarehouseId: '',
    defaultCashVaultId: '',
    defaultBankVaultId: '',
    defaultOwnerEmployeeCode: '',
    defaultVatPct: String(companyVars.defaultVatPct ?? 8),
    stockValuationMethod: companyVars.inventoryMethod || 'FEFO',
    autoPostJournal: true,
    autoDeductStock: true,
    requireApprovalAboveVnd: String(companyVars.autoApprovalLimitVnd ?? 20_000_000),
    docPrefix: '',
    notes: '',
  });

  useEffect(() => {
    const b = moduleBindings[selectedBindingModule];
    const modMeta = CONFIGURABLE_MODULES.find((m) => m.id === selectedBindingModule);
    setBindingDraft({
      enabled: b?.enabled !== false,
      defaultBranchId: b?.defaultBranchId || '',
      defaultWarehouseId: b?.defaultWarehouseId || '',
      secondaryWarehouseId: b?.secondaryWarehouseId || '',
      defaultCashVaultId: b?.defaultCashVaultId || '',
      defaultBankVaultId: b?.defaultBankVaultId || '',
      defaultOwnerEmployeeCode: b?.defaultOwnerEmployeeCode || '',
      defaultVatPct: String(b?.defaultVatPct ?? companyVars.defaultVatPct ?? 8),
      stockValuationMethod: b?.stockValuationMethod || companyVars.inventoryMethod || 'FEFO',
      autoPostJournal: b?.autoPostJournal !== false,
      autoDeductStock: b?.autoDeductStock !== false,
      requireApprovalAboveVnd: String(
        b?.requireApprovalAboveVnd ?? companyVars.autoApprovalLimitVnd ?? 20_000_000
      ),
      docPrefix: b?.docPrefix || modMeta?.defaultPrefix || '',
      notes: b?.notes || '',
    });
  }, [selectedBindingModule, moduleBindings, companyVars]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotice('err', 'Vui lòng chọn tệp hình ảnh (PNG, JPG, SVG, WebP).');
      return;
    }
    if (file.size > 1_500_000) {
      showNotice('err', 'Dung lượng logo tối đa 1.5MB để đảm bảo xuất Excel/PDF nhanh.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVarsForm((prev) => ({ ...prev, companyLogoUrl: reader.result as string }));
        showNotice('ok', 'Đã tải ảnh logo lên bản nháp — nhấn "Lưu Biến Hệ thống" để áp dụng.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveVariables = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền sửa Biến Hệ thống.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/variables', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(varsForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu cấu hình.');
      if (data.state) onStateUpdated(data.state);
      showNotice('ok', 'Đã lưu Biến hệ thống & Logo công ty cho toàn bộ phân hệ và báo cáo Excel/PDF.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetZero = async (preserveSetup: boolean) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa / reset dữ liệu về 0.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/reset-zero', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preserveSetup }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể reset dữ liệu về 0.');
      if (data.state) onStateUpdated(data.state);
      setResetConfirmMode('none');
      showNotice(
        'ok',
        preserveSetup
          ? 'Đã đưa toàn bộ số liệu phát sinh về 0 (giữ nguyên danh mục Setup).'
          : 'Đã đưa toàn bộ hệ thống ERP & POS về trạng thái sạch 0 hoàn toàn.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi reset dữ liệu.');
    } finally {
      setBusy(false);
    }
  };

  const startEditWarehouse = (wh: ErpWarehouseLocation) => {
    setEditingWarehouseId(wh.id);
    setWhForm({
      code: wh.code,
      name: wh.name,
      tier: (wh.tier || 'central_hub') as ErpWarehouseTier,
      parentWarehouseId: wh.parentWarehouseId || '',
      region: wh.region || 'Miền Nam',
      address: wh.address || '',
      managerName: wh.managerName || '',
      managerPhone: wh.managerPhone || '',
      capacityUnits: String(wh.capacityUnits ?? 5000),
      autoReplenishFromParent: wh.autoReplenishFromParent !== false,
      dropshipPartnerName: wh.dropshipPartnerName || '',
    });
    setNotice(null);
  };

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền thêm/sửa Kho hàng.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/warehouses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingWarehouseId ? { id: editingWarehouseId } : {}),
          ...whForm,
          capacityUnits: Number(whForm.capacityUnits || 0),
          parentWarehouseId: whForm.tier === 'central_hub' ? '' : whForm.parentWarehouseId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu kho hàng.');
      if (data.state) onStateUpdated(data.state);
      const wasEditing = Boolean(editingWarehouseId);
      setEditingWarehouseId(null);
      setWhForm(emptyWhForm);
      showNotice(
        'ok',
        wasEditing
          ? `Đã cập nhật thông tin kho ${data.warehouse?.name || ''} thành công.`
          : `Đã khởi tạo kho ${data.warehouse?.name || ''} thành công.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu kho.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteWarehouse = async (id: string) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa Kho hàng.`);
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/setup/warehouses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa kho.');
      if (data.state) onStateUpdated(data.state);
      if (editingWarehouseId === id) {
        setEditingWarehouseId(null);
        setWhForm(emptyWhForm);
      }
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã xóa kho hàng và tự động gỡ liên kết phân hệ.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi xóa kho.');
    } finally {
      setBusy(false);
    }
  };

  const getProductChannels = (p: ErpProductMaster): ErpProductSalesChannel[] =>
    Array.isArray(p.salesChannels) && p.salesChannels.length > 0 ? p.salesChannels : ['erp_fmcg'];

  const startEditProduct = (p: ErpProductMaster) => {
    setEditingProductId(p.id);
    setPrdForm({
      sku: p.sku,
      barcode: p.barcode || '',
      name: p.name,
      brand: p.brand || companyVars.companyShortName || 'ROAR COFFEE®',
      catalogGroup: p.catalogGroup || 'Sản phẩm chính',
      category: p.category === 'service_fee' ? 'fmcg_dry' : p.category,
      unit: p.unit || 'Gói',
      standardCostVnd: String(p.standardCostVnd ?? 0),
      baseListPriceVnd: String(p.baseListPriceVnd ?? 0),
      defaultVatPct: String(p.defaultVatPct ?? 8),
      minStockQty: String(p.minStockQty ?? 10),
      shelfLifeDays: String(p.shelfLifeDays ?? 365),
      openingQty: '0',
      warehouseId: '',
      description: p.description || '',
      active: p.active !== false,
      salesChannels: getProductChannels(p),
      posFnbPriceVnd: p.posFnbPriceVnd ? String(p.posFnbPriceVnd) : '',
      posFnbCategory: p.posFnbCategory || 'Đồ uống',
      posFnbStation: p.posFnbStation || 'bar',
      posFnbPrepMinutes: String(p.posFnbPrepMinutes ?? 4),
      posFnbModifiersText: p.posFnbModifiersText || '',
      posRetailPriceVnd: p.posRetailPriceVnd ? String(p.posRetailPriceVnd) : '',
      posRetailCategory: p.posRetailCategory || '',
      posRetailShelfTag: p.posRetailShelfTag || '',
    });
    setNotice(null);
  };

  const toggleFormChannel = (ch: ErpProductSalesChannel) => {
    setPrdForm((prev) => {
      const exists = prev.salesChannels.includes(ch);
      const next = exists
        ? prev.salesChannels.filter((c) => c !== ch)
        : [...prev.salesChannels, ch];
      return {
        ...prev,
        salesChannels: next.length > 0 ? next : [ch],
      };
    });
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditProducts) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền thêm/sửa Sản phẩm.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingProductId ? { id: editingProductId } : {}),
          ...prdForm,
          standardCostVnd: Number(prdForm.standardCostVnd || 0),
          baseListPriceVnd: Number(prdForm.baseListPriceVnd || 0),
          defaultVatPct: Number(prdForm.defaultVatPct || 0),
          minStockQty: Number(prdForm.minStockQty || 0),
          shelfLifeDays: Number(prdForm.shelfLifeDays || 365),
          openingQty: Number(prdForm.openingQty || 0),
          posFnbPriceVnd: prdForm.posFnbPriceVnd ? Number(prdForm.posFnbPriceVnd) : undefined,
          posFnbPrepMinutes: Number(prdForm.posFnbPrepMinutes || 4),
          posRetailPriceVnd: prdForm.posRetailPriceVnd ? Number(prdForm.posRetailPriceVnd) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu sản phẩm.');
      if (data.state) onStateUpdated(data.state);
      const wasEditing = Boolean(editingProductId);
      setEditingProductId(null);
      setPrdForm(createEmptyPrdForm());
      const fnbNote =
        prdForm.salesChannels.includes('pos_fnb')
          ? ` · Đã đồng bộ POS F&B (${data.syncedFnbCount ?? 0} món)`
          : '';
      showNotice(
        'ok',
        wasEditing
          ? `Đã cập nhật sản phẩm ${data.product?.sku || ''}${fnbNote}.`
          : `Đã thêm sản phẩm ${data.product?.sku || ''} vào Danh mục chuẩn${fnbNote}.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu sản phẩm.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkChannels = async (
    productIds: string[],
    salesChannels: ErpProductSalesChannel[],
    mode: 'set' | 'add' | 'remove' = 'set',
    successLabel = ''
  ) => {
    if (!canEditProducts) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền cấu hình kênh bán sản phẩm.`);
      return;
    }
    if (productIds.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/products/bulk-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productIds, salesChannels, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật kênh bán sản phẩm.');
      if (data.state) onStateUpdated(data.state);
      setSelectedProductIds([]);
      showNotice(
        'ok',
        successLabel ||
          `Đã cập nhật kênh bán cho ${data.updatedCount || productIds.length} sản phẩm (Đồng bộ POS F&B: ${data.syncedFnbCount ?? 0} món).`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi cập nhật kênh bán.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleRowChannel = (p: ErpProductMaster, ch: ErpProductSalesChannel) => {
    if (!canEditProducts || busy) return;
    const current = getProductChannels(p);
    const has = current.includes(ch);
    const next = has ? current.filter((c) => c !== ch) : [...current, ch];
    if (next.length === 0) {
      showNotice('err', 'Mỗi sản phẩm phải thuộc ít nhất 1 kênh bán hàng.');
      return;
    }
    void handleBulkChannels(
      [p.id],
      next,
      'set',
      `Đã cập nhật kênh bán cho ${p.sku}: ${next.map((c) => (c === 'erp_fmcg' ? 'ERP B2B' : c === 'pos_fnb' ? 'POS F&B' : 'POS Bán lẻ')).join(' + ')}.`
    );
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseProductsFromStandardExcel(buf);
      setExcelFileName(file.name);
      setExcelImportPreview(parsed);
      if (parsed.validRows.length === 0) {
        showNotice(
          'err',
          `File "${file.name}" không có dòng sản phẩm hợp lệ. Vui lòng tải Form chuẩn (.xlsx) và điền đủ Ma_SKU + Ten_San_Pham.`
        );
      }
    } catch {
      showNotice('err', 'Không đọc được file Excel. Vui lòng dùng định dạng .xlsx, .xls hoặc .csv.');
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!canEditProducts || !excelImportPreview || excelImportPreview.validRows.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/products/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: excelImportPreview.validRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nhập sản phẩm từ Excel thất bại.');
      if (data.state) onStateUpdated(data.state);
      setExcelImportPreview(null);
      setExcelFileName('');
      showNotice(
        'ok',
        `Đã nhập Excel thành công: tạo mới ${data.createdCount || 0} SKU, cập nhật ${data.updatedCount || 0} SKU · Đồng bộ POS F&B: ${data.syncedFnbCount || 0} món.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi nhập sản phẩm Excel.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!canDeleteProducts) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa Sản phẩm.`);
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/setup/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa sản phẩm.');
      if (data.state) onStateUpdated(data.state);
      if (editingProductId === id) {
        setEditingProductId(null);
        setPrdForm(createEmptyPrdForm());
      }
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã xóa sản phẩm và tự động gỡ khỏi thực đơn POS liên kết.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi xóa sản phẩm.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportRoarProducts = async () => {
    if (!canEditProducts) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền nạp danh mục Sản phẩm.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/import-roar-products', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể nạp sản phẩm ROAR Coffee.');
      if (data.state) onStateUpdated(data.state);
      showNotice(
        'ok',
        `Đã nạp ${data.importedCount || 0} sản phẩm chính hãng ROAR COFFEE® vào Danh mục chuẩn (tồn kho & đơn hàng vẫn giữ nguyên 0).`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi nạp sản phẩm ROAR Coffee.');
    } finally {
      setBusy(false);
    }
  };

  const startEditEmployee = (emp: ErpEmployeeProfile) => {
    setEditingEmployeeId(emp.id);
    setEmpForm({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      workEmail: emp.workEmail || '',
      workPhone: emp.workPhone || '',
      departmentId: emp.departmentId || COMPANY_DEPARTMENTS[0]?.id || 'sales',
      jobTitle: emp.jobTitle || '',
      rbacRoleId: emp.rbacRoleId || 'sales_executive',
      workLocation: emp.workLocation || 'Trụ sở chính',
      baseSalaryVnd: String(emp.baseSalaryVnd ?? 0),
      bankName: emp.bankName || '',
      bankAccountNo: emp.bankAccountNo || '',
      loginPassword: '',
      memberRole: emp.rbacRoleId === 'ceo' || emp.rbacRoleId === 'cfo' ? 'manager' : 'staff',
    });
    setNotice(null);
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền thêm/sửa Nhân sự.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const dept = COMPANY_DEPARTMENTS.find((d) => d.id === empForm.departmentId);
      const res = await memberAuthFetch('/api/erp/setup/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingEmployeeId ? { id: editingEmployeeId } : {}),
          ...empForm,
          departmentName: dept?.name || 'Khối Kinh doanh',
          baseSalaryVnd: Number(empForm.baseSalaryVnd || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu nhân viên.');
      if (data.state) onStateUpdated(data.state);
      const wasEditing = Boolean(editingEmployeeId);
      setEditingEmployeeId(null);
      setEmpForm(emptyEmpForm);
      showNotice(
        'ok',
        wasEditing
          ? `Đã cập nhật hồ sơ nhân viên ${data.employee?.fullName || ''}.`
          : `Đã khởi tạo hồ sơ & tài khoản nhân viên ${data.employee?.fullName || ''}.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu nhân viên.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa Nhân sự.`);
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/setup/employees/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa nhân viên.');
      if (data.state) onStateUpdated(data.state);
      if (editingEmployeeId === id) {
        setEditingEmployeeId(null);
        setEmpForm(emptyEmpForm);
      }
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã xóa hồ sơ nhân viên.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi xóa nhân viên.');
    } finally {
      setBusy(false);
    }
  };

  const startEditAccount = (v: ErpCashVault) => {
    if (v.accountCode === '112') {
      setEditingBankId(v.id);
      setBankForm({
        code: v.code,
        name: v.name,
        bankName: v.bankName || '',
        bankAccountNo: v.bankAccountNo || '',
        bankAccountHolder: v.bankAccountHolder || '',
        bankBranch: v.bankBranch || '',
        openingBalanceVnd: String(v.openingBalanceVnd ?? 0),
        vietQrEnabled: v.vietQrEnabled !== false,
      });
    } else {
      setEditingCashId(v.id);
      setCashForm({
        code: v.code,
        name: v.name,
        branchType:
          v.branchType === 'retail_drawer' || v.branchType === 'fnb_drawer'
            ? v.branchType
            : 'hq_safe',
        warehouseId: v.warehouseId || '',
        custodianName: v.custodianName || '',
        openingBalanceVnd: String(v.openingBalanceVnd ?? 0),
        floatLimitVnd: String(v.floatLimitVnd ?? 0),
      });
    }
    setNotice(null);
  };

  const handleCreateAccount = async (e: React.FormEvent, accountCode: '111' | '112') => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền thêm/sửa Quỹ & Ngân hàng.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const editingId = accountCode === '111' ? editingCashId : editingBankId;
      const payload =
        accountCode === '111'
          ? {
              ...(editingId ? { id: editingId } : {}),
              ...cashForm,
              accountCode: '111',
              openingBalanceVnd: Number(cashForm.openingBalanceVnd || 0),
              floatLimitVnd: Number(cashForm.floatLimitVnd || 0),
            }
          : {
              ...(editingId ? { id: editingId } : {}),
              ...bankForm,
              accountCode: '112',
              openingBalanceVnd: Number(bankForm.openingBalanceVnd || 0),
            };
      const res = await memberAuthFetch('/api/erp/setup/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu tài khoản tiền/ngân hàng.');
      if (data.state) onStateUpdated(data.state);
      const wasEditing = Boolean(editingId);
      if (accountCode === '111') {
        setEditingCashId(null);
        setCashForm(emptyCashForm);
      } else {
        setEditingBankId(null);
        setBankForm(emptyBankForm);
      }
      showNotice(
        'ok',
        accountCode === '111'
          ? wasEditing
            ? 'Đã cập nhật Két quỹ Tiền mặt (TK 111) và đồng bộ GL.'
            : 'Đã tạo Két quỹ Tiền mặt (TK 111) và đồng bộ số dư đầu kỳ GL.'
          : wasEditing
            ? 'Đã cập nhật Tài khoản Ngân hàng (TK 112) và đồng bộ GL.'
            : 'Đã tạo Tài khoản Ngân hàng (TK 112) và đồng bộ số dư đầu kỳ GL.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa Quỹ / Ngân hàng.`);
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/setup/accounts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa tài khoản.');
      if (data.state) onStateUpdated(data.state);
      if (editingCashId === id) {
        setEditingCashId(null);
        setCashForm(emptyCashForm);
      }
      if (editingBankId === id) {
        setEditingBankId(null);
        setBankForm(emptyBankForm);
      }
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã xóa tài khoản tiền/ngân hàng.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi xóa tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền sửa Kết nối Phân hệ.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(
        `/api/erp/setup/module-bindings/${encodeURIComponent(selectedBindingModule)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...bindingDraft,
            defaultVatPct: Number(bindingDraft.defaultVatPct || 0),
            requireApprovalAboveVnd: Number(bindingDraft.requireApprovalAboveVnd || 0),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu cấu hình phân hệ.');
      if (data.state) onStateUpdated(data.state);
      showNotice('ok', 'Đã lưu liên kết cấu hình phân hệ trực tiếp với Master Setup.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu liên kết phân hệ.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetBinding = async (moduleId: ErpSubModuleId) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền đặt lại cấu hình mặc định.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(
        `/api/erp/setup/module-bindings/${encodeURIComponent(moduleId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể đặt lại mặc định.');
      if (data.state) onStateUpdated(data.state);
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã khôi phục cấu hình phân hệ về mặc định ban đầu.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi khôi phục cấu hình.');
    } finally {
      setBusy(false);
    }
  };

  const eligibleParentWarehouses = useMemo(() => {
    const allowed = WAREHOUSE_TIER_META[whForm.tier].allowedParents;
    if (allowed.length === 0) return [];
    return warehouses.filter(
      (w) =>
        w.id !== editingWarehouseId &&
        allowed.includes((w.tier || 'central_hub') as ErpWarehouseTier)
    );
  }, [warehouses, whForm.tier, editingWarehouseId]);

  const warehouseCountsByTier = useMemo(
    () => ({
      central_hub: warehouses.filter((w) => (w.tier || 'central_hub') === 'central_hub'),
      dispatch_hub: warehouses.filter((w) => w.tier === 'dispatch_hub'),
      distribution_wh: warehouses.filter((w) => w.tier === 'distribution_wh'),
      dropshipping_hub: warehouses.filter((w) => w.tier === 'dropshipping_hub'),
    }),
    [warehouses]
  );

  const productChannelStats = useMemo(() => {
    let linked3 = 0;
    let fnb = 0;
    let retail = 0;
    let erp = 0;
    for (const p of products) {
      const ch = getProductChannels(p);
      const hasE = ch.includes('erp_fmcg');
      const hasF = ch.includes('pos_fnb');
      const hasR = ch.includes('pos_retail');
      if (hasE) erp += 1;
      if (hasF) fnb += 1;
      if (hasR) retail += 1;
      if (hasE && hasF && hasR) linked3 += 1;
    }
    return { linked3, fnb, retail, erp };
  }, [products]);

  const logoPreviewSrc =
    varsForm.companyLogoUrl || getDefaultCompanyLogoDataUri(varsForm.companyShortName);

  const handleFillBranchCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showNotice('err', 'Trình duyệt không hỗ trợ lấy tọa độ GPS tự động.');
      return;
    }
    setLocatingBranchGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBranchForm((p) => ({
          ...p,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocatingBranchGps(false);
        showNotice(
          'ok',
          `Đã lấy tọa độ GPS hiện tại (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} · sai số ±${Math.round(pos.coords.accuracy)}m).`
        );
      },
      (err) => {
        setLocatingBranchGps(false);
        showNotice('err', `Không lấy được GPS: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const startEditBranch = (br: ErpBusinessBranch) => {
    setEditingBranchId(br.id);
    setBranchForm({
      code: br.code,
      name: br.name,
      branchType: br.branchType,
      parentBranchId: br.parentBranchId || '',
      region: br.region || 'Miền Nam',
      province: br.province || 'TP. Hồ Chí Minh',
      address: br.address || '',
      taxSubCode: br.taxSubCode || '',
      businessLicenseNo: br.businessLicenseNo || '',
      phone: br.phone || '',
      email: br.email || '',
      managerName: br.managerName || '',
      linkedWarehouseId: br.linkedWarehouseId || '',
      linkedCashVaultId: br.linkedCashVaultId || '',
      linkedBankVaultId: br.linkedBankVaultId || '',
      latitude: br.latitude !== undefined ? String(br.latitude) : '',
      longitude: br.longitude !== undefined ? String(br.longitude) : '',
      geofenceRadiusMeters: String(br.geofenceRadiusMeters ?? 150),
      operatingHours: br.operatingHours || '08:00 - 17:30',
      status: br.status || 'active',
      syncAttendanceLocation: br.syncAttendanceLocation !== false,
      note: br.note || '',
    });
    setNotice(null);
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền thêm/sửa Chi nhánh.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/setup/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingBranchId ? { id: editingBranchId } : {}),
          ...branchForm,
          latitude: branchForm.latitude ? Number(branchForm.latitude) : undefined,
          longitude: branchForm.longitude ? Number(branchForm.longitude) : undefined,
          geofenceRadiusMeters: Number(branchForm.geofenceRadiusMeters || 150),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu chi nhánh / địa điểm kinh doanh.');
      if (data.state) onStateUpdated(data.state);
      const wasEditing = Boolean(editingBranchId);
      setEditingBranchId(null);
      setBranchForm(emptyBranchForm);
      showNotice(
        'ok',
        `${wasEditing ? 'Đã cập nhật' : 'Đã lưu'} Chi nhánh / Địa điểm kinh doanh ${data.branch?.code || ''}${
          data.branch?.linkedAttendanceLocationId
            ? ' và đồng bộ sang điểm Chấm công QR/GPS.'
            : '.'
        }`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi lưu chi nhánh.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBranch = async (id: string) => {
    if (!canDeleteSystemConfig) {
      showNotice('err', `Vai trò "${activeRoleLabel}" không có quyền xóa Chi nhánh.`);
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/setup/branches/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa chi nhánh.');
      if (data.state) onStateUpdated(data.state);
      if (editingBranchId === id) {
        setEditingBranchId(null);
        setBranchForm(emptyBranchForm);
      }
      setConfirmDeleteKey(null);
      showNotice('ok', 'Đã xóa chi nhánh / địa điểm kinh doanh.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Lỗi xóa chi nhánh.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{
    id: MasterSetupTabId;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'variables', label: 'Biến Hệ thống & Logo', icon: Building2 },
    { id: 'branches', label: 'Chi nhánh & Địa điểm KD', count: branches.length, icon: MapPin },
    { id: 'warehouses', label: 'Kho hàng 4 Cấp', count: warehouses.length, icon: Warehouse },
    { id: 'products', label: 'Sản phẩm & SKU', count: products.length, icon: Package },
    { id: 'employees', label: 'Tài khoản Nhân viên', count: employees.length, icon: Users },
    { id: 'cash', label: 'Tiền mặt (TK 111)', count: cashAccounts.length, icon: Wallet },
    { id: 'bank', label: 'Ngân hàng (TK 112)', count: bankAccounts.length, icon: CreditCard },
    {
      id: 'bindings',
      label: 'Kết nối Phân hệ',
      count: Object.keys(moduleBindings).length,
      icon: Link2,
    },
  ];

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20';
  const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1';

  return (
    <div className="space-y-5">
      {/* Top Corporate Readiness Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={logoPreviewSrc}
              alt={companyVars.companyShortName}
              className="h-12 w-12 rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white p-1 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Phân hệ Khởi tạo & Cấu hình Gốc (Master Setup)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {companyVars.companyName} · MST: {companyVars.taxCode || 'Chưa nhập'} · Chuẩn{' '}
                {companyVars.accountingStandard} · Xuất kho {companyVars.inventoryMethod} · VAT{' '}
                {companyVars.defaultVatPct}%
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Chi nhánh/ĐĐKD: </span>
              <span className="font-bold text-slate-900 dark:text-white">{branches.length}</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Kho 4 cấp: </span>
              <span className="font-bold text-slate-900 dark:text-white">{warehouses.length}</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">SKU: </span>
              <span className="font-bold text-slate-900 dark:text-white">{products.length}</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Nhân sự: </span>
              <span className="font-bold text-slate-900 dark:text-white">{employees.length}</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Két 111 / NH 112: </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {cashAccounts.length} / {bankAccounts.length}
              </span>
            </div>
          </div>
        </div>

        {/* RBAC Live Permission Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-3 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Phân quyền hiện tại ({activeRoleLabel}):
            </span>
            <span>
              Sản phẩm &amp; POS:{' '}
              <strong className={canEditProducts ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}>
                {canEditProducts ? 'Sửa' : 'Chỉ xem'}
              </strong>
              {' / '}
              <strong className={canDeleteProducts ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                {canDeleteProducts ? 'Xóa' : 'Khóa xóa'}
              </strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>
              Cấu hình hệ thống:{' '}
              <strong className={canEditSystemConfig ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}>
                {canEditSystemConfig ? 'Sửa' : 'Chỉ xem'}
              </strong>
              {' / '}
              <strong className={canDeleteSystemConfig ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                {canDeleteSystemConfig ? 'Xóa' : 'Khóa xóa'}
              </strong>
            </span>
          </div>
          {onOpenModule && (
            <button
              type="button"
              onClick={() => onOpenModule('enterprise_suite')}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Chỉnh Ma trận Phân quyền →
            </button>
          )}
        </div>

        {/* Clean Underline Tab Strip */}
        <div className="mt-5 flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setNotice(null);
                }}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span className="text-[11px] font-bold tabular-nums opacity-75">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline opacity-75 hover:opacity-100 whitespace-nowrap shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* ================= TAB 1: SYSTEM VARIABLES & LOGO ================= */}
      {activeTab === 'variables' && (
        <form onSubmit={handleSaveVariables} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Company Legal Info & Logo */}
            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="h-4 w-4 text-emerald-600" />
                Thông tin Pháp nhân & Logo Báo cáo Công ty (Excel / PDF)
              </h3>

              {/* Logo Upload + Preview */}
              <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 p-4">
                <img
                  src={logoPreviewSrc}
                  alt="Logo Công ty"
                  className="h-16 w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white object-contain p-1.5 shrink-0"
                />
                <div className="flex-1 min-w-[200px] space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Logo hiển thị trên mọi file Excel & PDF xuất từ các phân hệ
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={handleLogoFileChange}
                    />
                    <button
                      type="button"
                      onClick={() => logoFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Tải Logo từ máy
                    </button>
                    {varsForm.companyLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setVarsForm((p) => ({ ...p, companyLogoUrl: '' }))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Dùng Logo mặc định
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Hoặc dán URL logo (https://... hoặc /assets/...)"
                    value={varsForm.companyLogoUrl || ''}
                    onChange={(e) =>
                      setVarsForm((p) => ({ ...p, companyLogoUrl: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Tên pháp nhân công ty (hiển thị đầu trang báo cáo)</label>
                  <input
                    type="text"
                    required
                    value={varsForm.companyName}
                    onChange={(e) => setVarsForm((p) => ({ ...p, companyName: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tên thương hiệu viết tắt</label>
                  <input
                    type="text"
                    required
                    value={varsForm.companyShortName}
                    onChange={(e) =>
                      setVarsForm((p) => ({ ...p, companyShortName: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Mã số thuế (MST)</label>
                  <input
                    type="text"
                    value={varsForm.taxCode}
                    onChange={(e) => setVarsForm((p) => ({ ...p, taxCode: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Hotline</label>
                  <input
                    type="text"
                    value={varsForm.hotline}
                    onChange={(e) => setVarsForm((p) => ({ ...p, hotline: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email công ty</label>
                  <input
                    type="email"
                    value={varsForm.email}
                    onChange={(e) => setVarsForm((p) => ({ ...p, email: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Địa chỉ trụ sở chính</label>
                  <input
                    type="text"
                    value={varsForm.address}
                    onChange={(e) => setVarsForm((p) => ({ ...p, address: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Global Accounting & Operating Variables */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-emerald-600" />
                Biến Vận hành & Kế toán Chuẩn
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Chuẩn Kế toán</label>
                  <select
                    value={varsForm.accountingStandard}
                    onChange={(e) =>
                      setVarsForm((p) => ({
                        ...p,
                        accountingStandard: e.target.value === 'TT133' ? 'TT133' : 'TT200',
                      }))
                    }
                    className={inputCls}
                  >
                    <option value="TT200">Thông tư 200</option>
                    <option value="TT133">Thông tư 133</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Đơn vị tiền tệ</label>
                  <select
                    value={varsForm.currency}
                    onChange={(e) =>
                      setVarsForm((p) => ({
                        ...p,
                        currency: e.target.value === 'USD' ? 'USD' : 'VND',
                      }))
                    }
                    className={inputCls}
                  >
                    <option value="VND">VND (đ)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Thuế VAT mặc định (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={varsForm.defaultVatPct}
                    onChange={(e) =>
                      setVarsForm((p) => ({ ...p, defaultVatPct: Number(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Phương pháp Xuất kho</label>
                  <select
                    value={varsForm.inventoryMethod}
                    onChange={(e) =>
                      setVarsForm((p) => ({
                        ...p,
                        inventoryMethod: e.target.value as 'FEFO' | 'FIFO' | 'AVG',
                      }))
                    }
                    className={inputCls}
                  >
                    <option value="FEFO">FEFO (Hết hạn trước)</option>
                    <option value="FIFO">FIFO (Nhập trước xuất trước)</option>
                    <option value="AVG">Bình quân gia quyền (AVG)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Tồn tối thiểu mặc định</label>
                  <input
                    type="number"
                    min={0}
                    value={varsForm.defaultMinStockQty}
                    onChange={(e) =>
                      setVarsForm((p) => ({ ...p, defaultMinStockQty: Number(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Cảnh báo cận date (ngày)</label>
                  <input
                    type="number"
                    min={1}
                    value={varsForm.nearExpiryAlertDays}
                    onChange={(e) =>
                      setVarsForm((p) => ({ ...p, nearExpiryAlertDays: Number(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Hạn mức trình duyệt tự động (VND)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000000}
                    value={varsForm.autoApprovalLimitVnd}
                    onChange={(e) =>
                      setVarsForm((p) => ({
                        ...p,
                        autoApprovalLimitVnd: Number(e.target.value),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Tiền tố Mã chứng từ chuẩn
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['salesOrder', 'Đơn bán'],
                      ['purchaseOrder', 'Đơn mua'],
                      ['stockIn', 'Nhập kho'],
                      ['stockOut', 'Xuất kho'],
                      ['cashReceipt', 'Phiếu thu'],
                      ['cashPayment', 'Phiếu chi'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <div key={k}>
                      <label className="block text-[11px] text-slate-500 mb-0.5">{lbl}</label>
                      <input
                        type="text"
                        value={varsForm.docPrefixes[k]}
                        onChange={(e) =>
                          setVarsForm((p) => ({
                            ...p,
                            docPrefixes: { ...p.docPrefixes, [k]: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !canEditSystemConfig}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                {canEditSystemConfig ? <Save className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {!canEditSystemConfig
                  ? 'Chỉ xem (Thiếu quyền Sửa Cấu hình)'
                  : busy
                    ? 'Đang lưu...'
                    : 'Lưu Biến Hệ thống & Logo'}
              </button>
            </div>
          </div>

          {/* Safe Reset-to-0 Control Box */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" />
                Khởi tạo lại Dữ liệu về 0 (Zero-State Reset)
              </div>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Toàn bộ số liệu ERP &amp; POS hiện đã ở mức sạch 0. Bạn có thể xóa chứng từ phát sinh bất kỳ lúc nào mà vẫn giữ danh mục Kho, Sản phẩm, Nhân sự và Quỹ đã cài đặt.
              </p>
            </div>

            {resetConfirmMode === 'none' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || !canDeleteSystemConfig}
                  onClick={() => setResetConfirmMode('keep_setup')}
                  title={!canDeleteSystemConfig ? 'Thiếu quyền Xóa Cấu hình' : undefined}
                  className="rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Reset số liệu về 0 (giữ Setup)
                </button>
                <button
                  type="button"
                  disabled={busy || !canDeleteSystemConfig}
                  onClick={() => setResetConfirmMode('wipe_all')}
                  title={!canDeleteSystemConfig ? 'Thiếu quyền Xóa Cấu hình' : undefined}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Xóa sạch toàn bộ về 0
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-400">
                  {resetConfirmMode === 'keep_setup'
                    ? 'Xác nhận xóa chứng từ phát sinh về 0 (giữ Setup)?'
                    : 'Xác nhận xóa trắng toàn bộ kể cả danh mục Setup về 0?'}
                </span>
                <button
                  type="button"
                  disabled={busy || !canDeleteSystemConfig}
                  onClick={() => handleResetZero(resetConfirmMode === 'keep_setup')}
                  className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-800 whitespace-nowrap shrink-0"
                >
                  Xác nhận Reset
                </button>
                <button
                  type="button"
                  onClick={() => setResetConfirmMode('none')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {/* ================= TAB 2: 4-TIER MULTI-LEVEL WAREHOUSES ================= */}
      {activeTab === 'warehouses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Create Warehouse Form */}
          <form
            onSubmit={handleCreateWarehouse}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-emerald-600" />
                {editingWarehouseId ? `Đang sửa Kho: ${whForm.code}` : 'Khởi tạo Kho hàng 4 Cấp độ'}
              </h3>
              {editingWarehouseId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingWarehouseId(null);
                    setWhForm(emptyWhForm);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy sửa
                </button>
              )}
            </div>

            <div>
              <label className={labelCls}>Cấp độ Kho trong Chuỗi cung ứng</label>
              <select
                value={whForm.tier}
                onChange={(e) =>
                  setWhForm((p) => ({
                    ...p,
                    tier: e.target.value as ErpWarehouseTier,
                    parentWarehouseId: '',
                  }))
                }
                className={inputCls}
              >
                <option value="central_hub">Cấp 1 · Kho Trung tâm (Central Hub)</option>
                <option value="dispatch_hub">Cấp 2 · Kho Điều phối (Dispatch Hub)</option>
                <option value="distribution_wh">Cấp 3 · Kho Phân phối (Distribution WH)</option>
                <option value="dropshipping_hub">Cấp 4 · Hub Dropshipping (Đối tác / TMĐT)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {WAREHOUSE_TIER_META[whForm.tier].description}
              </p>
            </div>

            {whForm.tier !== 'central_hub' && (
              <div>
                <label className={labelCls}>Trực thuộc Kho Cấp trên</label>
                <select
                  value={whForm.parentWarehouseId}
                  onChange={(e) =>
                    setWhForm((p) => ({ ...p, parentWarehouseId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chọn kho cấp trên (nếu có) --</option>
                  {eligibleParentWarehouses.map((pw) => (
                    <option key={pw.id} value={pw.id}>
                      [{pw.code}] {pw.name} ({WAREHOUSE_TIER_LABELS[(pw.tier || 'central_hub') as ErpWarehouseTier]})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mã kho *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: KTT-HCM"
                  value={whForm.code}
                  onChange={(e) => setWhForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Khu vực / Vùng</label>
                <input
                  type="text"
                  placeholder="Miền Nam / Miền Bắc"
                  value={whForm.region}
                  onChange={(e) => setWhForm((p) => ({ ...p, region: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Tên kho hàng *</label>
              <input
                type="text"
                required
                placeholder="VD: Kho Trung tâm TP.HCM"
                value={whForm.name}
                onChange={(e) => setWhForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>

            {whForm.tier === 'dropshipping_hub' && (
              <div>
                <label className={labelCls}>Đối tác Dropshipping / Sàn liên kết</label>
                <input
                  type="text"
                  placeholder="VD: Shopee Fulfillment / TikTok Hub / Đối tác CTV"
                  value={whForm.dropshipPartnerName}
                  onChange={(e) =>
                    setWhForm((p) => ({ ...p, dropshipPartnerName: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            )}

            <div>
              <label className={labelCls}>Địa chỉ kho</label>
              <input
                type="text"
                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành"
                value={whForm.address}
                onChange={(e) => setWhForm((p) => ({ ...p, address: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>Thủ kho</label>
                <input
                  type="text"
                  placeholder="Họ tên"
                  value={whForm.managerName}
                  onChange={(e) => setWhForm((p) => ({ ...p, managerName: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>SĐT Thủ kho</label>
                <input
                  type="text"
                  placeholder="09xx..."
                  value={whForm.managerPhone}
                  onChange={(e) => setWhForm((p) => ({ ...p, managerPhone: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Sức chứa (ĐV)</label>
                <input
                  type="number"
                  min={0}
                  value={whForm.capacityUnits}
                  onChange={(e) => setWhForm((p) => ({ ...p, capacityUnits: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
              <input
                type="checkbox"
                checked={whForm.autoReplenishFromParent}
                onChange={(e) =>
                  setWhForm((p) => ({ ...p, autoReplenishFromParent: e.target.checked }))
                }
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>Tự động đề xuất điều chuyển bổ sung từ kho cấp trên khi dưới định mức</span>
            </label>

            <button
              type="submit"
              disabled={busy || !canEditSystemConfig}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {!canEditSystemConfig ? (
                <Lock className="h-4 w-4" />
              ) : editingWarehouseId ? (
                <Save className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {!canEditSystemConfig
                ? 'Thiếu quyền Sửa Cấu hình'
                : editingWarehouseId
                  ? 'Cập nhật Kho hàng'
                  : 'Khởi tạo Kho hàng'}
            </button>
          </form>

          {/* 4-Tier Visual Hierarchy */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                ['central_hub', 'dispatch_hub', 'distribution_wh', 'dropshipping_hub'] as ErpWarehouseTier[]
              ).map((tierKey) => (
                <div
                  key={tierKey}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
                >
                  <div className={`text-[11px] font-bold ${WAREHOUSE_TIER_META[tierKey].badgeColor}`}>
                    {WAREHOUSE_TIER_META[tierKey].shortLabel}
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {warehouseCountsByTier[tierKey].length}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  Sơ đồ Chuỗi Kho 4 Cấp (Trung tâm → Điều phối → Phân phối → Dropshipping)
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  Tổng: {warehouses.length} kho
                </span>
              </div>

              {warehouses.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Hiện có <strong>0 kho hàng</strong>. Hãy tạo <strong>Cấp 1 · Kho Trung tâm</strong> trước, sau đó nối tiếp Kho Điều phối, Kho Phân phối và các Hub Dropshipping.
                </div>
              ) : (
                <div className="space-y-4">
                  {(
                    [
                      'central_hub',
                      'dispatch_hub',
                      'distribution_wh',
                      'dropshipping_hub',
                    ] as ErpWarehouseTier[]
                  ).map((tierKey) => {
                    const list = warehouseCountsByTier[tierKey];
                    if (list.length === 0) return null;
                    return (
                      <div key={tierKey} className="space-y-2">
                        <div className={`text-xs font-bold ${WAREHOUSE_TIER_META[tierKey].badgeColor}`}>
                          {WAREHOUSE_TIER_META[tierKey].title} ({list.length})
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                          {list.map((wh: ErpWarehouseLocation) => (
                            <div
                              key={wh.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white">
                                  [{wh.code}] {wh.name}
                                </div>
                                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                                  {wh.parentWarehouseName
                                    ? `Trực thuộc: ${wh.parentWarehouseName} · `
                                    : 'Cấp gốc · '}
                                  {wh.region || 'Toàn quốc'} · Thủ kho: {wh.managerName} · Sức chứa:{' '}
                                  <span className="tabular-nums">
                                    {(wh.capacityUnits || 0).toLocaleString('vi-VN')}
                                  </span>
                                  {wh.dropshipPartnerName ? ` · Đối tác: ${wh.dropshipPartnerName}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {canEditSystemConfig && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => startEditWarehouse(wh)}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap shrink-0"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Sửa
                                  </button>
                                )}
                                {canDeleteSystemConfig && (
                                  confirmDeleteKey === `wh:${wh.id}` ? (
                                    <span className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleDeleteWarehouse(wh.id)}
                                        className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                                      >
                                        Xác nhận xóa
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="px-1.5 py-1 text-[11px] text-slate-500 hover:underline"
                                      >
                                        Hủy
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setConfirmDeleteKey(`wh:${wh.id}`)}
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap shrink-0"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Xóa
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: PRODUCTS, MULTI-CHANNEL POS & EXCEL IMPORT/EXPORT ================= */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Product Create / Edit + Multi-Channel Form */}
          <form
            onSubmit={handleCreateProduct}
            className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="h-4 w-4 text-emerald-600" />
                {editingProductId
                  ? `Đang sửa SKU: ${prdForm.sku}`
                  : 'Setup Sản phẩm Đa kênh (ERP · POS F&B · POS Bán lẻ)'}
              </h3>
              {editingProductId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProductId(null);
                    setPrdForm(createEmptyPrdForm());
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy sửa
                </button>
              )}
            </div>

            <fieldset disabled={!canEditProducts || busy} className="space-y-3 disabled:opacity-75">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Mã SKU *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: ROAR-ARB-500"
                    value={prdForm.sku}
                    onChange={(e) => setPrdForm((p) => ({ ...p, sku: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Mã vạch (Barcode)</label>
                  <input
                    type="text"
                    placeholder="893..."
                    value={prdForm.barcode}
                    onChange={(e) => setPrdForm((p) => ({ ...p, barcode: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Tên sản phẩm *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Cà phê Arabica Cầu Đất Rang Mộc 500g"
                  value={prdForm.name}
                  onChange={(e) => setPrdForm((p) => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Thương hiệu</label>
                  <input
                    type="text"
                    placeholder="ROAR COFFEE®"
                    value={prdForm.brand}
                    onChange={(e) => setPrdForm((p) => ({ ...p, brand: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nhóm sản phẩm</label>
                  <input
                    type="text"
                    placeholder="Cà phê Rang Xay / RTD / Quà tặng..."
                    value={prdForm.catalogGroup}
                    onChange={(e) => setPrdForm((p) => ({ ...p, catalogGroup: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Phân loại kho</label>
                  <select
                    value={prdForm.category}
                    onChange={(e) =>
                      setPrdForm((p) => ({
                        ...p,
                        category: e.target.value as ErpProductMaster['category'],
                      }))
                    }
                    className={inputCls}
                  >
                    <option value="fmcg_dry">Hàng khô / Cà phê rang xay</option>
                    <option value="fmcg_beverage">Đồ uống đóng chai / RTD</option>
                    <option value="fnb_fresh">Món pha chế / Nguyên liệu F&amp;B</option>
                    <option value="packaging">Bao bì &amp; Vật tư</option>
                    <option value="retail_goods">Hàng bán lẻ / Quà tặng</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Đơn vị tính</label>
                  <input
                    type="text"
                    value={prdForm.unit}
                    onChange={(e) => setPrdForm((p) => ({ ...p, unit: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Giá vốn chuẩn (VND)</label>
                  <input
                    type="number"
                    min={0}
                    value={prdForm.standardCostVnd}
                    onChange={(e) => setPrdForm((p) => ({ ...p, standardCostVnd: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Giá bán chung / ERP B2B (VND)</label>
                  <input
                    type="number"
                    min={0}
                    value={prdForm.baseListPriceVnd}
                    onChange={(e) => setPrdForm((p) => ({ ...p, baseListPriceVnd: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={labelCls}>VAT (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={prdForm.defaultVatPct}
                    onChange={(e) => setPrdForm((p) => ({ ...p, defaultVatPct: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tồn tối thiểu</label>
                  <input
                    type="number"
                    min={0}
                    value={prdForm.minStockQty}
                    onChange={(e) => setPrdForm((p) => ({ ...p, minStockQty: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>HSD (ngày)</label>
                  <input
                    type="number"
                    min={1}
                    value={prdForm.shelfLifeDays}
                    onChange={(e) => setPrdForm((p) => ({ ...p, shelfLifeDays: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* MULTI-CHANNEL DISTRIBUTION SETUP: ERP B2B · POS F&B · POS RETAIL · ALL 3 */}
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-emerald-600" />
                    Kênh bán &amp; Liên kết Đa kênh (1–3 nơi)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPrdForm((p) => ({
                        ...p,
                        salesChannels: ['erp_fmcg', 'pos_fnb', 'pos_retail'],
                      }))
                    }
                    className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                  >
                    Liên kết bán cả 3 nơi
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'erp_fmcg', label: 'ERP B2B', sub: 'Phân phối sỉ', icon: Package },
                      { id: 'pos_fnb', label: 'POS F&B', sub: 'Chuỗi quán', icon: Coffee },
                      { id: 'pos_retail', label: 'POS Bán lẻ', sub: 'Chuỗi cửa hàng', icon: Store },
                    ] as const
                  ).map((ch) => {
                    const active = prdForm.salesChannels.includes(ch.id);
                    const Icon = ch.icon;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleFormChannel(ch.id)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-emerald-600 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-2xs'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-xs font-bold">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{ch.label}</span>
                        </div>
                        <div className="text-[10px] opacity-80 mt-0.5">{ch.sub}</div>
                      </button>
                    );
                  })}
                </div>

                {/* POS F&B Specific Config */}
                {prdForm.salesChannels.includes('pos_fnb') && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                    <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      <Coffee className="h-3 w-3" />
                      Cấu hình POS F&amp;B (Tự động đồng bộ vào Thực đơn Quán &amp; KDS)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Giá bán POS F&amp;B (để trống = giá chung)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder={prdForm.baseListPriceVnd || '0'}
                          value={prdForm.posFnbPriceVnd}
                          onChange={(e) =>
                            setPrdForm((p) => ({ ...p, posFnbPriceVnd: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Nhóm thực đơn F&amp;B
                        </label>
                        <select
                          value={prdForm.posFnbCategory}
                          onChange={(e) =>
                            setPrdForm((p) => ({
                              ...p,
                              posFnbCategory: e.target.value as NonNullable<
                                ErpProductMaster['posFnbCategory']
                              >,
                            }))
                          }
                          className={inputCls}
                        >
                          <option value="Đồ uống">Đồ uống</option>
                          <option value="Món chính">Món chính</option>
                          <option value="Khai vị">Khai vị</option>
                          <option value="Tráng miệng">Tráng miệng</option>
                          <option value="Combo">Combo / Mang về</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Trạm Pha chế / Bếp (KDS)
                        </label>
                        <select
                          value={prdForm.posFnbStation}
                          onChange={(e) =>
                            setPrdForm((p) => ({
                              ...p,
                              posFnbStation: e.target.value as NonNullable<
                                ErpProductMaster['posFnbStation']
                              >,
                            }))
                          }
                          className={inputCls}
                        >
                          <option value="bar">Quầy Bar / Pha chế</option>
                          <option value="hot_kitchen">Bếp Nóng</option>
                          <option value="dessert">Bánh &amp; Tráng miệng</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Thời gian làm (phút)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={prdForm.posFnbPrepMinutes}
                          onChange={(e) =>
                            setPrdForm((p) => ({ ...p, posFnbPrepMinutes: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Tùy chọn Topping / Đường / Đá (cách nhau dấu phẩy)
                      </label>
                      <input
                        type="text"
                        placeholder="VD: Ít đá, Ít đường, Size L (+10k), Sữa yến mạch (+12k)"
                        value={prdForm.posFnbModifiersText}
                        onChange={(e) =>
                          setPrdForm((p) => ({ ...p, posFnbModifiersText: e.target.value }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}

                {/* POS Retail Chain Specific Config */}
                {prdForm.salesChannels.includes('pos_retail') && (
                  <div className="rounded-lg border border-sky-200 dark:border-sky-900/60 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                    <div className="text-[11px] font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1">
                      <Store className="h-3 w-3" />
                      Cấu hình POS Chuỗi Bán lẻ (Showroom / Cửa hàng / Siêu thị mini)
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Giá bán lẻ (VND)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder={prdForm.baseListPriceVnd || '0'}
                          value={prdForm.posRetailPriceVnd}
                          onChange={(e) =>
                            setPrdForm((p) => ({ ...p, posRetailPriceVnd: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Ngành hàng bán lẻ
                        </label>
                        <input
                          type="text"
                          placeholder="Cà phê Hạt & Bột..."
                          value={prdForm.posRetailCategory}
                          onChange={(e) =>
                            setPrdForm((p) => ({ ...p, posRetailCategory: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Mã kệ / Quầy
                        </label>
                        <input
                          type="text"
                          placeholder="KỆ A1"
                          value={prdForm.posRetailShelfTag}
                          onChange={(e) =>
                            setPrdForm((p) => ({ ...p, posRetailShelfTag: e.target.value }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!editingProductId && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tồn đầu kỳ tùy chọn (để 0 nếu chưa nhập kho)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>Số lượng đầu kỳ</label>
                      <input
                        type="number"
                        min={0}
                        value={prdForm.openingQty}
                        onChange={(e) => setPrdForm((p) => ({ ...p, openingQty: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Nhập vào Kho</label>
                      <select
                        value={prdForm.warehouseId}
                        onChange={(e) => setPrdForm((p) => ({ ...p, warehouseId: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">-- Chọn kho --</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            [{w.code}] {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={prdForm.active}
                    onChange={(e) => setPrdForm((p) => ({ ...p, active: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>Đang kinh doanh (Active)</span>
                </label>
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={busy || !canEditProducts}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {!canEditProducts ? (
                <Lock className="h-4 w-4" />
              ) : editingProductId ? (
                <Save className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {!canEditProducts
                ? 'Thiếu quyền Sửa Sản phẩm'
                : editingProductId
                  ? 'Cập nhật Sản phẩm & Đồng bộ Kênh'
                  : 'Lưu Sản phẩm mới'}
            </button>
          </form>

          {/* Product Directory + Excel Standard Form Export/Import + Bulk 3-Channel Linker */}
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Danh mục Sản phẩm Đa kênh ({products.length} SKU)
                </h3>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  Liên kết 3 nơi: <strong>{productChannelStats.linked3}</strong> · POS F&amp;B:{' '}
                  <strong>{productChannelStats.fnb}</strong> · POS Bán lẻ:{' '}
                  <strong>{productChannelStats.retail}</strong> · ERP B2B:{' '}
                  <strong>{productChannelStats.erp}</strong>
                </span>
              </div>

              {/* Standard Form Excel Export / Template / Import + ROAR Seed */}
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={excelFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={handleExcelFileSelected}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => downloadProductStandardTemplate()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-600 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Tải Form chuẩn
                </button>
                {canExportExcel && (
                  <button
                    type="button"
                    disabled={busy || products.length === 0}
                    onClick={() =>
                      exportProductsToStandardExcel(
                        products,
                        productChannelFilter === 'all' ? 'ToanBo' : productChannelFilter
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-600 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-600" />
                    Xuất Excel ({products.length})
                  </button>
                )}
                {canEditProducts && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => excelFileRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Nhập từ Excel
                  </button>
                )}
                {canEditProducts && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleImportRoarProducts}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Nạp ROAR
                  </button>
                )}
              </div>
            </div>

            {/* Excel Import Preview Panel */}
            {excelImportPreview && (
              <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Xem trước Nhập Excel: {excelFileName} · Hợp lệ:{' '}
                    <span className="tabular-nums">{excelImportPreview.validRows.length}</span> dòng
                    {excelImportPreview.errors.length > 0 && (
                      <span className="text-rose-600 ml-1">
                        · Lỗi: {excelImportPreview.errors.length} dòng
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || excelImportPreview.validRows.length === 0}
                      onClick={handleConfirmExcelImport}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Xác nhận nhập {excelImportPreview.validRows.length} sản phẩm
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExcelImportPreview(null);
                        setExcelFileName('');
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
                {excelImportPreview.errors.length > 0 && (
                  <div className="text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5">
                    {excelImportPreview.errors.slice(0, 4).map((e) => (
                      <div key={e.rowNumber}>
                        Dòng {e.rowNumber}: {e.reason}
                      </div>
                    ))}
                  </div>
                )}
                {excelImportPreview.validRows.length > 0 && (
                  <div className="overflow-x-auto rounded border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="px-2 py-1">SKU</th>
                          <th className="px-2 py-1">Tên sản phẩm</th>
                          <th className="px-2 py-1">Kênh bán</th>
                          <th className="px-2 py-1 text-right">Giá bán</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {excelImportPreview.validRows.slice(0, 5).map((r) => (
                          <tr key={`${r.rowNumber}-${r.sku}`}>
                            <td className="px-2 py-1 font-mono font-bold">{r.sku}</td>
                            <td className="px-2 py-1">{r.name}</td>
                            <td className="px-2 py-1">
                              {r.salesChannels.length === 3
                                ? 'Liên kết 3 nơi'
                                : r.salesChannels
                                    .map((c) =>
                                      c === 'erp_fmcg'
                                        ? 'ERP'
                                        : c === 'pos_fnb'
                                          ? 'POS F&B'
                                          : 'POS Bán lẻ'
                                    )
                                    .join(' + ')}
                            </td>
                            <td className="px-2 py-1 text-right tabular-nums">
                              {fmtVnd(r.baseListPriceVnd)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Channel Filter Strip */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2.5 text-xs">
              {(
                [
                  { id: 'all', label: `Tất cả (${products.length})` },
                  { id: 'linked_3', label: `Liên kết 3 nơi (${productChannelStats.linked3})` },
                  { id: 'pos_fnb', label: `POS F&B (${productChannelStats.fnb})` },
                  { id: 'pos_retail', label: `POS Bán lẻ (${productChannelStats.retail})` },
                  { id: 'erp_fmcg', label: `ERP B2B (${productChannelStats.erp})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProductChannelFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    productChannelFilter === tab.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {products.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Tìm nhanh theo mã SKU, barcode, ký tự đầu (VD: drm, cp, mc), tên không dấu..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            {products.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                Hiện có <strong>0 sản phẩm</strong>. Nhấn <strong>Nhập từ Excel</strong> (form chuẩn), <strong>Nạp ROAR</strong> hoặc khai báo SKU mới bên trái.
              </div>
            ) : (() => {
              const qNorm = normalizeVietnameseSearch(productSearch);
              const qCompact = qNorm.replace(/[\s-]+/g, '');
              const filtered = products.filter((p) => {
                const ch = getProductChannels(p);
                if (productChannelFilter === 'linked_3') {
                  if (!(ch.includes('erp_fmcg') && ch.includes('pos_fnb') && ch.includes('pos_retail'))) {
                    return false;
                  }
                } else if (productChannelFilter !== 'all') {
                  if (!ch.includes(productChannelFilter)) return false;
                }
                if (!qNorm) return true;
                const nameNorm = normalizeVietnameseSearch(p.name);
                const acro = computeProductAcronym(p.name);
                const skuNorm = normalizeVietnameseSearch(p.sku);
                const grpNorm = normalizeVietnameseSearch(p.catalogGroup || '');
                return (
                  skuNorm.includes(qNorm) ||
                  skuNorm.replace(/[\s-]+/g, '').includes(qCompact) ||
                  nameNorm.includes(qNorm) ||
                  acro.startsWith(qCompact) ||
                  grpNorm.includes(qNorm) ||
                  String(p.barcode || '').includes(qCompact)
                );
              });

              const allFilteredSelected =
                filtered.length > 0 && filtered.every((p) => selectedProductIds.includes(p.id));

              return (
                <>
                  {/* Bulk Multi-Channel Assignment Bar */}
                  {canEditProducts && selectedProductIds.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs">
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">
                        Đã chọn {selectedProductIds.length} sản phẩm:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleBulkChannels(
                              selectedProductIds,
                              ['erp_fmcg', 'pos_fnb', 'pos_retail'],
                              'set',
                              `Đã liên kết ${selectedProductIds.length} sản phẩm bán đồng thời cả 3 nơi (ERP B2B + POS F&B + POS Bán lẻ).`
                            )
                          }
                          className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          Liên kết bán cả 3 nơi
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleBulkChannels(selectedProductIds, ['pos_fnb'], 'add')
                          }
                          className="rounded-md border border-amber-500 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 whitespace-nowrap"
                        >
                          + Bật POS F&amp;B
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleBulkChannels(selectedProductIds, ['pos_retail'], 'add')
                          }
                          className="rounded-md border border-sky-500 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-50 whitespace-nowrap"
                        >
                          + Bật POS Bán lẻ
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleBulkChannels(selectedProductIds, ['erp_fmcg'], 'set')
                          }
                          className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                        >
                          Chỉ ERP B2B
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProductIds([])}
                          className="text-[11px] text-slate-500 hover:underline px-1"
                        >
                          Bỏ chọn
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          {canEditProducts && (
                            <th className="py-2 pr-2 w-6">
                              <input
                                type="checkbox"
                                checked={allFilteredSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedProductIds(filtered.map((p) => p.id));
                                  } else {
                                    setSelectedProductIds([]);
                                  }
                                }}
                                title="Chọn tất cả đang lọc"
                                className="rounded border-slate-300 text-emerald-600"
                              />
                            </th>
                          )}
                          <th className="py-2 pr-3 font-semibold">SKU / Sản phẩm ({filtered.length})</th>
                          <th className="py-2 px-2 font-semibold">Kênh bán (Click bật/tắt)</th>
                          <th className="py-2 px-2 font-semibold text-right">Giá bán</th>
                          <th className="py-2 px-2 font-semibold text-right">Tồn</th>
                          <th className="py-2 pl-2 text-right font-semibold">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filtered.map((p) => {
                          const onHand = stockLots
                            .filter((l) => l.sku === p.sku)
                            .reduce((s, l) => s + (l.qtyOnHand || 0), 0);
                          const acro = computeProductAcronym(p.name).toUpperCase().slice(0, 6);
                          const ch = getProductChannels(p);
                          const is3 =
                            ch.includes('erp_fmcg') &&
                            ch.includes('pos_fnb') &&
                            ch.includes('pos_retail');
                          const isSelected = selectedProductIds.includes(p.id);
                          return (
                            <tr
                              key={p.id}
                              className={
                                editingProductId === p.id
                                  ? 'bg-emerald-50/60 dark:bg-emerald-950/30'
                                  : undefined
                              }
                            >
                              {canEditProducts && (
                                <td className="py-2.5 pr-2 align-top">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) =>
                                      setSelectedProductIds((prev) =>
                                        e.target.checked
                                          ? [...prev, p.id]
                                          : prev.filter((id) => id !== p.id)
                                      )
                                    }
                                    className="rounded border-slate-300 text-emerald-600 mt-0.5"
                                  />
                                </td>
                              )}
                              <td className="py-2.5 pr-3">
                                <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                  <span>
                                    {p.sku} · {p.name}
                                  </span>
                                  {!p.active && (
                                    <span className="text-[10px] font-semibold text-rose-600">
                                      [Tạm ẩn]
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {p.catalogGroup || 'ROAR'} · ĐVT: {p.unit} · VAT {p.defaultVatPct}% ·
                                  VT: <span className="font-mono">{acro}</span>
                                  {p.posRetailShelfTag ? ` · ${p.posRetailShelfTag}` : ''}
                                </div>
                              </td>
                              <td className="py-2.5 px-2">
                                <div className="flex flex-wrap items-center gap-1">
                                  {(
                                    [
                                      { id: 'erp_fmcg', label: 'ERP', onCls: 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
                                      { id: 'pos_fnb', label: 'F&B', onCls: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
                                      { id: 'pos_retail', label: 'Bán lẻ', onCls: 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300' },
                                    ] as const
                                  ).map((item) => {
                                    const on = ch.includes(item.id);
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        disabled={!canEditProducts || busy}
                                        onClick={() => handleQuickToggleRowChannel(p, item.id)}
                                        title={
                                          canEditProducts
                                            ? `Click để ${on ? 'tắt' : 'bật'} kênh ${item.label}`
                                            : undefined
                                        }
                                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap ${
                                          on
                                            ? item.onCls
                                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-slate-400'
                                        }`}
                                      >
                                        {item.label}
                                      </button>
                                    );
                                  })}
                                  {is3 ? (
                                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                      ✓ 3 nơi
                                    </span>
                                  ) : (
                                    canEditProducts && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          handleBulkChannels(
                                            [p.id],
                                            ['erp_fmcg', 'pos_fnb', 'pos_retail'],
                                            'set',
                                            `Đã liên kết ${p.sku} bán đồng thời cả 3 nơi.`
                                          )
                                        }
                                        className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                                      >
                                        +3 nơi
                                      </button>
                                    )
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-right tabular-nums">
                                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {fmtVnd(p.baseListPriceVnd)}
                                </div>
                                {(p.posFnbPriceVnd || p.posRetailPriceVnd) && (
                                  <div className="text-[10px] text-slate-500">
                                    {p.posFnbPriceVnd ? `F&B: ${fmtVnd(p.posFnbPriceVnd)}` : ''}
                                    {p.posFnbPriceVnd && p.posRetailPriceVnd ? ' · ' : ''}
                                    {p.posRetailPriceVnd ? `Lẻ: ${fmtVnd(p.posRetailPriceVnd)}` : ''}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right tabular-nums font-bold text-slate-900 dark:text-white">
                                {onHand.toLocaleString('vi-VN')}
                              </td>
                              <td className="py-2.5 pl-2 text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {canEditProducts && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => startEditProduct(p)}
                                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      Sửa
                                    </button>
                                  )}
                                  {canDeleteProducts && (
                                    confirmDeleteKey === `prd:${p.id}` ? (
                                      <span className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => handleDeleteProduct(p.id)}
                                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                                        >
                                          Xóa ngay
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="px-1 text-[11px] text-slate-500 hover:underline"
                                        >
                                          Hủy
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => setConfirmDeleteKey(`prd:${p.id}`)}
                                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Xóa
                                      </button>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ================= TAB 4: EMPLOYEES & ACCOUNTS ================= */}
      {activeTab === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateEmployee}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-600" />
                {editingEmployeeId ? 'Chỉnh sửa Hồ sơ Nhân viên' : 'Khởi tạo Hồ sơ & Tài khoản Nhân viên'}
              </h3>
              {editingEmployeeId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEmployeeId(null);
                    setEmpForm(emptyEmpForm);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Hủy sửa
                </button>
              )}
            </div>
            {!canEditSystemConfig && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Vai trò hiện tại không có quyền <strong>Sửa Cấu hình</strong> (chỉ xem).
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mã nhân viên *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: NV-001"
                  value={empForm.employeeCode}
                  onChange={(e) => setEmpForm((p) => ({ ...p, employeeCode: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Họ và tên *</label>
                <input
                  type="text"
                  required
                  placeholder="Nguyễn Văn A"
                  value={empForm.fullName}
                  onChange={(e) => setEmpForm((p) => ({ ...p, fullName: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Email công việc</label>
                <input
                  type="email"
                  placeholder="ten@roarcoffee.vn"
                  value={empForm.workEmail}
                  onChange={(e) => setEmpForm((p) => ({ ...p, workEmail: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Số điện thoại</label>
                <input
                  type="text"
                  placeholder="09xx..."
                  value={empForm.workPhone}
                  onChange={(e) => setEmpForm((p) => ({ ...p, workPhone: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Phòng ban</label>
                <select
                  value={empForm.departmentId}
                  onChange={(e) => setEmpForm((p) => ({ ...p, departmentId: e.target.value }))}
                  className={inputCls}
                >
                  {COMPANY_DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Vai trò Phân quyền (RBAC)</label>
                <select
                  value={empForm.rbacRoleId}
                  onChange={(e) => setEmpForm((p) => ({ ...p, rbacRoleId: e.target.value }))}
                  className={inputCls}
                >
                  {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                    <option key={acc.roleId} value={acc.roleId}>
                      {acc.titleVi}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Chức danh</label>
                <input
                  type="text"
                  placeholder="Trưởng kho / Kế toán..."
                  value={empForm.jobTitle}
                  onChange={(e) => setEmpForm((p) => ({ ...p, jobTitle: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Lương cơ bản (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={empForm.baseSalaryVnd}
                  onChange={(e) => setEmpForm((p) => ({ ...p, baseSalaryVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mật khẩu đăng nhập (≥ 6 ký tự)</label>
                <input
                  type="password"
                  placeholder="Để trống nếu chưa cấp"
                  value={empForm.loginPassword}
                  onChange={(e) => setEmpForm((p) => ({ ...p, loginPassword: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Cấp tài khoản</label>
                <select
                  value={empForm.memberRole}
                  onChange={(e) =>
                    setEmpForm((p) => ({
                      ...p,
                      memberRole: e.target.value === 'manager' ? 'manager' : 'staff',
                    }))
                  }
                  className={inputCls}
                >
                  <option value="staff">Nhân viên (Staff)</option>
                  <option value="manager">Quản lý / Admin (Manager)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !canEditSystemConfig}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {editingEmployeeId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {busy
                ? 'Đang lưu...'
                : editingEmployeeId
                  ? 'Cập nhật Hồ sơ Nhân viên'
                  : 'Tạo Hồ sơ & Tài khoản Nhân viên'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Danh sách Tài khoản Nhân viên đã khởi tạo ({employees.length})
            </h3>
            {employees.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                Hiện có <strong>0 hồ sơ nhân viên</strong> trong cơ sở dữ liệu vận hành. Tạo nhân viên bên trái để gán phụ trách cho từng phân hệ & kho hàng.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Mã NV / Họ tên</th>
                      <th className="py-2 px-2 font-semibold">Phòng ban · Chức danh</th>
                      <th className="py-2 px-2 font-semibold text-right">Lương cơ bản</th>
                      <th className="py-2 pl-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {employees.map((emp) => (
                      <tr key={emp.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {emp.employeeCode} · {emp.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {emp.workEmail} · Role: {emp.rbacRoleId}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                          {emp.departmentName} · {emp.jobTitle}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-semibold">
                          {fmtVnd(emp.baseSalaryVnd)}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {canEditSystemConfig && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startEditEmployee(emp)}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Sửa
                              </button>
                            )}
                            {canDeleteSystemConfig &&
                              (confirmDeleteKey === `emp:${emp.id}` ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeleteEmployee(emp.id)}
                                    className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                                  >
                                    Xác nhận
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                                  >
                                    Hủy
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteKey(`emp:${emp.id}`)}
                                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Xóa
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 5: CASH VAULTS (TK 111) ================= */}
      {activeTab === 'cash' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => handleCreateAccount(e, '111')}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-600" />
                {editingCashId ? 'Chỉnh sửa Két Tiền mặt (TK 111)' : 'Khởi tạo Tài khoản Tiền mặt / Két quỹ (TK 111)'}
              </h3>
              {editingCashId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCashId(null);
                    setCashForm({
                      code: '',
                      name: '',
                      branchType: 'hq_safe',
                      warehouseId: '',
                      custodianName: '',
                      openingBalanceVnd: '0',
                      floatLimitVnd: '50000000',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Hủy sửa
                </button>
              )}
            </div>
            {!canEditSystemConfig && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Vai trò hiện tại không có quyền <strong>Sửa Cấu hình</strong> (chỉ xem).
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mã quỹ *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: QUY-TM-HQ"
                  value={cashForm.code}
                  onChange={(e) => setCashForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Loại két quỹ</label>
                <select
                  value={cashForm.branchType}
                  onChange={(e) =>
                    setCashForm((p) => ({
                      ...p,
                      branchType: e.target.value as 'hq_safe' | 'retail_drawer' | 'fnb_drawer',
                    }))
                  }
                  className={inputCls}
                >
                  <option value="hq_safe">Két tổng Trụ sở chính</option>
                  <option value="retail_drawer">Két thu ngân Bán lẻ / Kho</option>
                  <option value="fnb_drawer">Két quầy POS Cửa hàng F&B</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Tên quỹ tiền mặt *</label>
              <input
                type="text"
                required
                placeholder="VD: Két Tiền mặt Trụ sở Chính (VND)"
                value={cashForm.name}
                onChange={(e) => setCashForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Gắn với Kho / Chi nhánh</label>
                <select
                  value={cashForm.warehouseId}
                  onChange={(e) => setCashForm((p) => ({ ...p, warehouseId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">-- Không gắn cố định --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      [{w.code}] {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Thủ quỹ phụ trách</label>
                <input
                  type="text"
                  placeholder="Họ tên thủ quỹ"
                  value={cashForm.custodianName}
                  onChange={(e) => setCashForm((p) => ({ ...p, custodianName: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Số dư đầu kỳ (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={cashForm.openingBalanceVnd}
                  onChange={(e) =>
                    setCashForm((p) => ({ ...p, openingBalanceVnd: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Định mức tồn quỹ tối đa</label>
                <input
                  type="number"
                  min={0}
                  step={1000000}
                  value={cashForm.floatLimitVnd}
                  onChange={(e) => setCashForm((p) => ({ ...p, floatLimitVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !canEditSystemConfig}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {editingCashId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {busy
                ? 'Đang lưu...'
                : editingCashId
                  ? 'Cập nhật Két Tiền mặt (TK 111)'
                  : 'Lưu Két Tiền mặt (TK 111)'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Danh sách Tài khoản Tiền mặt — TK 111 ({cashAccounts.length})
              </h3>
              <span className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                Tổng dư: {fmtVnd(cashAccounts.reduce((s, v) => s + (v.currentBalanceVnd || 0), 0))}
              </span>
            </div>

            {cashAccounts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                Hiện có <strong>0 két tiền mặt (TK 111)</strong>. Số dư tiền mặt toàn hệ thống đang là <strong>0 đ</strong>.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cashAccounts.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        [{v.code}] {v.name}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Thủ quỹ: {v.custodianName}
                        {v.warehouseName ? ` · Gắn kho: ${v.warehouseName}` : ''} · Định mức:{' '}
                        {fmtVnd(v.floatLimitVnd)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right tabular-nums">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(v.currentBalanceVnd)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Đầu kỳ: {fmtVnd(v.openingBalanceVnd)}
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        {canEditSystemConfig && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => startEditAccount(v)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                        )}
                        {canDeleteSystemConfig &&
                          (confirmDeleteKey === `acc:${v.id}` ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteAccount(v.id)}
                                className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                              >
                                Xác nhận
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                              >
                                Hủy
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteKey(`acc:${v.id}`)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Xóa
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 6: BANK ACCOUNTS (TK 112) ================= */}
      {activeTab === 'bank' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => handleCreateAccount(e, '112')}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                {editingBankId ? 'Chỉnh sửa Tài khoản Ngân hàng (TK 112)' : 'Khởi tạo Tài khoản Ngân hàng (TK 112)'}
              </h3>
              {editingBankId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBankId(null);
                    setBankForm({
                      code: '',
                      name: '',
                      bankName: '',
                      bankAccountNo: '',
                      bankBranch: '',
                      bankAccountHolder: '',
                      vietQrEnabled: true,
                      openingBalanceVnd: '0',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Hủy sửa
                </button>
              )}
            </div>
            {!canEditSystemConfig && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Vai trò hiện tại không có quyền <strong>Sửa Cấu hình</strong> (chỉ xem).
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mã nội bộ *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: NH-VCB-01"
                  value={bankForm.code}
                  onChange={(e) => setBankForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Ngân hàng</label>
                <input
                  type="text"
                  placeholder="Vietcombank / Techcombank / MB"
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Tên gọi tài khoản *</label>
              <input
                type="text"
                required
                placeholder="VD: VCB Doanh nghiệp - Thu hộ B2B & POS"
                value={bankForm.name}
                onChange={(e) => setBankForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Số tài khoản</label>
                <input
                  type="text"
                  placeholder="007100..."
                  value={bankForm.bankAccountNo}
                  onChange={(e) => setBankForm((p) => ({ ...p, bankAccountNo: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Chi nhánh</label>
                <input
                  type="text"
                  placeholder="CN TP.HCM"
                  value={bankForm.bankBranch}
                  onChange={(e) => setBankForm((p) => ({ ...p, bankBranch: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Chủ tài khoản</label>
                <input
                  type="text"
                  placeholder={companyVars.companyName}
                  value={bankForm.bankAccountHolder}
                  onChange={(e) =>
                    setBankForm((p) => ({ ...p, bankAccountHolder: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Số dư đầu kỳ (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1000000}
                  value={bankForm.openingBalanceVnd}
                  onChange={(e) =>
                    setBankForm((p) => ({ ...p, openingBalanceVnd: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={bankForm.vietQrEnabled}
                onChange={(e) =>
                  setBankForm((p) => ({ ...p, vietQrEnabled: e.target.checked }))
                }
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>Kích hoạt VietQR tự động cho hóa đơn bán hàng & POS</span>
            </label>

            <button
              type="submit"
              disabled={busy || !canEditSystemConfig}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {editingBankId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {busy
                ? 'Đang lưu...'
                : editingBankId
                  ? 'Cập nhật Tài khoản Ngân hàng (TK 112)'
                  : 'Lưu Tài khoản Ngân hàng (TK 112)'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Danh sách Tài khoản Ngân hàng — TK 112 ({bankAccounts.length})
              </h3>
              <span className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                Tổng dư: {fmtVnd(bankAccounts.reduce((s, v) => s + (v.currentBalanceVnd || 0), 0))}
              </span>
            </div>

            {bankAccounts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                Hiện có <strong>0 tài khoản ngân hàng (TK 112)</strong>. Số dư ngân hàng toàn hệ thống đang là <strong>0 đ</strong>.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {bankAccounts.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        [{b.code}] {b.name}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {b.bankName || 'Ngân hàng'} · STK:{' '}
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {b.bankAccountNo || '—'}
                        </span>
                        {b.vietQrEnabled ? ' · VietQR Bật' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right tabular-nums">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(b.currentBalanceVnd)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Đầu kỳ: {fmtVnd(b.openingBalanceVnd)}
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        {canEditSystemConfig && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => startEditAccount(b)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                        )}
                        {canDeleteSystemConfig &&
                          (confirmDeleteKey === `acc:${b.id}` ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteAccount(b.id)}
                                className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                              >
                                Xác nhận
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                              >
                                Hủy
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteKey(`acc:${b.id}`)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Xóa
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 7: PER-MODULE LINKED SETUP BINDINGS ================= */}
      {activeTab === 'bindings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Module List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 max-h-[600px] overflow-y-auto">
            <div className="text-xs font-bold text-slate-900 dark:text-white px-1 pb-1">
              Chọn Phân hệ để Nối kết Cấu hình Setup
            </div>
            {CONFIGURABLE_MODULES.map((m) => {
              const b = moduleBindings[m.id];
              const wh = warehouses.find((w) => w.id === b?.defaultWarehouseId);
              const cash = cashAccounts.find((c) => c.id === b?.defaultCashVaultId);
              const bank = bankAccounts.find((c) => c.id === b?.defaultBankVaultId);
              const selected = selectedBindingModule === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedBindingModule(m.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {m.label}
                    </span>
                    <span className="text-[11px] text-slate-500">{m.group}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Kho: {wh ? wh.code : 'Chưa gắn'} · Két: {cash ? cash.code : '—'} · NH:{' '}
                    {bank ? bank.code : '—'} · VAT {b?.defaultVatPct ?? companyVars.defaultVatPct}%
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Module Binding Editor */}
          <form
            onSubmit={handleSaveBinding}
            className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-emerald-600" />
                  Cài đặt Riêng:{' '}
                  {CONFIGURABLE_MODULES.find((m) => m.id === selectedBindingModule)?.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đồng bộ 2 chiều với nút "Cài đặt phân hệ" ngay bên trong phân hệ này.
                </p>
              </div>
              {onOpenModule && (
                <button
                  type="button"
                  onClick={() => onOpenModule(selectedBindingModule)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap shrink-0"
                >
                  Mở phân hệ này
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className={labelCls}>Chi nhánh / Địa điểm Kinh doanh mặc định</label>
                <select
                  value={bindingDraft.defaultBranchId}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultBranchId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Dùng toàn công ty / Chưa gắn chi nhánh --</option>
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      [{br.code}] {br.name} · {BUSINESS_BRANCH_TYPE_LABELS[br.branchType]} ({br.province})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Kho chính mặc định (4 cấp)</label>
                <select
                  value={bindingDraft.defaultWarehouseId}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultWarehouseId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chưa chọn kho chính --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      [{w.code}] {w.name} ({WAREHOUSE_TIER_LABELS[(w.tier || 'central_hub') as ErpWarehouseTier]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Kho dự phòng / Hub Dropshipping</label>
                <select
                  value={bindingDraft.secondaryWarehouseId}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, secondaryWarehouseId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Không dùng kho phụ --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      [{w.code}] {w.name} ({WAREHOUSE_TIER_LABELS[(w.tier || 'central_hub') as ErpWarehouseTier]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Tài khoản Tiền mặt (TK 111)</label>
                <select
                  value={bindingDraft.defaultCashVaultId}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultCashVaultId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chưa gắn két tiền mặt --</option>
                  {cashAccounts.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.code}] {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Tài khoản Ngân hàng (TK 112)</label>
                <select
                  value={bindingDraft.defaultBankVaultId}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultBankVaultId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chưa gắn tài khoản ngân hàng --</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      [{b.code}] {b.name} {b.bankAccountNo ? `(${b.bankAccountNo})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Nhân sự Phụ trách phân hệ</label>
                <select
                  value={bindingDraft.defaultOwnerEmployeeCode}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultOwnerEmployeeCode: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chưa chỉ định --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.employeeCode}>
                      {emp.employeeCode} · {emp.fullName} ({emp.jobTitle})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Tiền tố chứng từ riêng</label>
                <input
                  type="text"
                  value={bindingDraft.docPrefix}
                  onChange={(e) => setBindingDraft((p) => ({ ...p, docPrefix: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>VAT áp dụng phân hệ (%)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={bindingDraft.defaultVatPct}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, defaultVatPct: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Phương pháp Xuất kho</label>
                <select
                  value={bindingDraft.stockValuationMethod}
                  onChange={(e) =>
                    setBindingDraft((p) => ({
                      ...p,
                      stockValuationMethod: e.target.value as 'FEFO' | 'FIFO' | 'AVG',
                    }))
                  }
                  className={inputCls}
                >
                  <option value="FEFO">FEFO (Hết hạn trước)</option>
                  <option value="FIFO">FIFO (Nhập trước xuất trước)</option>
                  <option value="AVG">Bình quân gia quyền (AVG)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>Ngưỡng bắt buộc Trình duyệt (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1000000}
                  value={bindingDraft.requireApprovalAboveVnd}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, requireApprovalAboveVnd: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={bindingDraft.autoPostJournal}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, autoPostJournal: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Tự động hạch toán Sổ cái GL</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={bindingDraft.autoDeductStock}
                  onChange={(e) =>
                    setBindingDraft((p) => ({ ...p, autoDeductStock: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Tự động trừ tồn Kho liên kết</span>
              </label>
            </div>

            <div>
              <label className={labelCls}>Ghi chú vận hành phân hệ</label>
              <input
                type="text"
                placeholder="VD: Đơn TMĐT xuất qua Hub Dropshipping, đối soát T+3 vào VCB..."
                value={bindingDraft.notes}
                onChange={(e) => setBindingDraft((p) => ({ ...p, notes: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="text-[11px] text-slate-500">
                {currentBinding?.updatedAt
                  ? `Cập nhật: ${new Date(currentBinding.updatedAt).toLocaleString('vi-VN')}`
                  : 'Đang dùng thông số kế thừa từ Master Setup'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canDeleteSystemConfig && currentBinding && (
                  confirmDeleteKey === `bind:${selectedBindingModule}` ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleResetBinding(selectedBindingModule)}
                        className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                      >
                        Xác nhận đặt lại
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(null)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
                      >
                        Hủy
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteKey(`bind:${selectedBindingModule}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Đặt lại mặc định
                    </button>
                  )
                )}
                {canEditSystemConfig ? (
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {busy ? 'Đang lưu...' : 'Lưu Kết nối Phân hệ'}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    <Lock className="h-3.5 w-3.5" />
                    Chỉ xem (không có quyền Sửa Cấu hình)
                  </span>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ================= TAB 1B: BRANCHES & BUSINESS LOCATIONS ================= */}
      {activeTab === 'branches' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Creation Form */}
          <form
            onSubmit={handleCreateBranch}
            className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-600" />
                {editingBranchId ? 'Chỉnh sửa Chi nhánh / ĐĐKD' : 'Thêm Chi nhánh / Địa điểm Kinh doanh'}
              </h3>
              {editingBranchId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBranchId(null);
                    setBranchForm(emptyBranchForm);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  Hủy sửa
                </button>
              ) : (
                <span className="text-[11px] font-medium text-slate-500">
                  Đồng bộ Kho · Quỹ · GPS Chấm công
                </span>
              )}
            </div>
            {!canEditSystemConfig && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Vai trò hiện tại không có quyền <strong>Sửa Cấu hình</strong> (chỉ xem).
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Mã chi nhánh / ĐĐKD *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: CN-HCM, CH-Q1, XRG-LD"
                  value={branchForm.code}
                  onChange={(e) => setBranchForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Loại hình đơn vị *</label>
                <select
                  value={branchForm.branchType}
                  onChange={(e) =>
                    setBranchForm((p) => ({
                      ...p,
                      branchType: e.target.value as ErpBusinessBranchType,
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(BUSINESS_BRANCH_TYPE_LABELS) as ErpBusinessBranchType[]).map(
                    (bt) => (
                      <option key={bt} value={bt}>
                        {BUSINESS_BRANCH_TYPE_LABELS[bt]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Tên Chi nhánh / Cửa hàng / Xưởng *</label>
              <input
                type="text"
                required
                placeholder="VD: Chi nhánh Miền Nam · Showroom ROAR Coffee Quận 1"
                value={branchForm.name}
                onChange={(e) => setBranchForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Trực thuộc đơn vị cấp trên</label>
                <select
                  value={branchForm.parentBranchId}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, parentBranchId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Trực thuộc Trụ sở chính --</option>
                  {branches
                    .filter((br) => br.id !== editingBranchId)
                    .map((br) => (
                      <option key={br.id} value={br.id}>
                        [{br.code}] {br.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Khu vực / Miền</label>
                <select
                  value={branchForm.region}
                  onChange={(e) => setBranchForm((p) => ({ ...p, region: e.target.value }))}
                  className={inputCls}
                >
                  <option value="Miền Nam">Miền Nam</option>
                  <option value="Miền Bắc">Miền Bắc</option>
                  <option value="Miền Trung">Miền Trung</option>
                  <option value="Tây Nguyên">Tây Nguyên</option>
                  <option value="Miền Tây">Miền Tây</option>
                  <option value="Toàn quốc">Toàn quốc</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tỉnh / Thành phố</label>
                <input
                  type="text"
                  placeholder="TP. Hồ Chí Minh, Hà Nội, Lâm Đồng..."
                  value={branchForm.province}
                  onChange={(e) => setBranchForm((p) => ({ ...p, province: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Giờ hoạt động</label>
                <input
                  type="text"
                  placeholder="08:00 - 17:30 hoặc 07:00 - 22:00"
                  value={branchForm.operatingHours}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, operatingHours: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Địa chỉ chi tiết (In trên hóa đơn / ĐĐKD)</label>
              <input
                type="text"
                placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                value={branchForm.address}
                onChange={(e) => setBranchForm((p) => ({ ...p, address: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>MST Chi nhánh / Mã số ĐĐKD</label>
                <input
                  type="text"
                  placeholder="VD: 0318889990-001 hoặc 00001"
                  value={branchForm.taxSubCode}
                  onChange={(e) => setBranchForm((p) => ({ ...p, taxSubCode: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Số Giấy CN ĐKĐĐKD</label>
                <input
                  type="text"
                  placeholder="Số giấy phép địa điểm KD"
                  value={branchForm.businessLicenseNo}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, businessLicenseNo: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Người quản lý / Giám đốc CN</label>
                <input
                  type="text"
                  placeholder="Họ tên người phụ trách"
                  value={branchForm.managerName}
                  onChange={(e) => setBranchForm((p) => ({ ...p, managerName: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Hotline / Điện thoại CN</label>
                <input
                  type="text"
                  placeholder="090x xxx xxx"
                  value={branchForm.phone}
                  onChange={(e) => setBranchForm((p) => ({ ...p, phone: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className={labelCls}>Gắn Kho vận hành</label>
                <select
                  value={branchForm.linkedWarehouseId}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, linkedWarehouseId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chọn kho --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      [{w.code}] {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Két tiền mặt (111)</label>
                <select
                  value={branchForm.linkedCashVaultId}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, linkedCashVaultId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chọn két --</option>
                  {cashAccounts.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.code}] {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Ngân hàng (112)</label>
                <select
                  value={branchForm.linkedBankVaultId}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, linkedBankVaultId: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value="">-- Chọn NH --</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      [{b.code}] {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* GPS Coordinates + Sync Attendance */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tọa độ GPS & Chấm công tại địa điểm
                </span>
                <button
                  type="button"
                  onClick={handleFillBranchCurrentGps}
                  disabled={locatingBranchGps}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-3 w-3" />
                  {locatingBranchGps ? 'Đang định vị...' : 'Lấy GPS hiện tại'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Vĩ độ (Lat)
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="10.776889"
                    value={branchForm.latitude}
                    onChange={(e) => setBranchForm((p) => ({ ...p, latitude: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Kinh độ (Lng)
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="106.700806"
                    value={branchForm.longitude}
                    onChange={(e) => setBranchForm((p) => ({ ...p, longitude: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Bán kính (m)
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={5000}
                    value={branchForm.geofenceRadiusMeters}
                    onChange={(e) =>
                      setBranchForm((p) => ({ ...p, geofenceRadiusMeters: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={branchForm.syncAttendanceLocation}
                  onChange={(e) =>
                    setBranchForm((p) => ({ ...p, syncAttendanceLocation: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Tự động tạo Điểm Chấm công QR & GPS tương ứng</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy || !canEditSystemConfig}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {editingBranchId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {busy
                ? 'Đang lưu...'
                : editingBranchId
                  ? 'Cập nhật Chi nhánh & Địa điểm Kinh doanh'
                  : 'Lưu Chi nhánh & Địa điểm Kinh doanh'}
            </button>
          </form>

          {/* Branches Directory List */}
          <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Mạng lưới Chi nhánh & Địa điểm Kinh doanh ({branches.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quản lý Trụ sở, Chi nhánh vùng, Văn phòng, Showroom, Cửa hàng F&B, Xưởng Rang xay & Điểm Nhượng quyền.
                </p>
              </div>
            </div>

            {branches.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-12 px-6 text-center space-y-2">
                <MapPin className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Chưa có Chi nhánh / Địa điểm kinh doanh nào (0)
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Khởi tạo Trụ sở chính, Chi nhánh miền, Showroom, Xưởng Rang xay hoặc Điểm bán bên trái để tự động kết nối kho vận, quỹ thu chi, phân quyền vùng và điểm chấm công QR/GPS.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {branches.map((br) => (
                  <div
                    key={br.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {br.code}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {br.name}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {BUSINESS_BRANCH_TYPE_LABELS[br.branchType]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {br.address || 'Chưa nhập địa chỉ'} · {br.province} ({br.region})
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {br.taxSubCode && <span>MST/ĐĐKD: {br.taxSubCode}</span>}
                        {br.phone && <span>ĐT: {br.phone}</span>}
                        {br.operatingHours && <span>Giờ: {br.operatingHours}</span>}
                        <span>
                          Quản lý:{' '}
                          <ErpEmployeeLink
                            name={br.managerName}
                            employeeCode={br.managerEmployeeCode}
                            className="text-[11px]"
                          />
                        </span>
                        {br.parentBranchName && <span>Trực thuộc: {br.parentBranchName}</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <span>
                          Kho:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {br.linkedWarehouseName || 'Chưa gắn'}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          Quỹ 111:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {br.linkedCashVaultName || '—'}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          NH 112:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {br.linkedBankVaultName || '—'}
                          </strong>
                        </span>
                        {br.latitude !== undefined && br.longitude !== undefined && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              GPS {br.latitude.toFixed(4)}, {br.longitude.toFixed(4)} (±
                              {br.geofenceRadiusMeters || 150}m · QR/GPS Ready)
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canEditSystemConfig && (
                        <button
                          type="button"
                          onClick={() => startEditBranch(br)}
                          disabled={busy}
                          title="Chỉnh sửa chi nhánh"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                      )}
                      {canDeleteSystemConfig &&
                        (confirmDeleteKey === `br:${br.id}` ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteBranch(br.id)}
                              disabled={busy}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                            >
                              Hủy
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`br:${br.id}`)}
                            disabled={busy}
                            title="Xóa chi nhánh"
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
