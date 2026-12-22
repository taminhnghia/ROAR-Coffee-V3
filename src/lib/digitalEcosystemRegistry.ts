/**
 * ROAR DOS 4.0 RC1 — Digital Ecosystem Registry (E01, E02, E05)
 *
 * Centralizes:
 * - Social Operating System: 4 channels + 7 content series (manual approval only; no auto-posting).
 * - Digital Asset Management (DAM): verified official `/assets/...` catalog entries (no external storage).
 * - ROAR AI Command Center: 8 RBAC-scoped read-only & propose-only assistant modes.
 */

export const SOCIAL_OS_CHANNELS = [
  { key: 'roar_coffee_vietnam', name: 'ROAR Coffee Vietnam', focusVi: 'Thương hiệu, sản phẩm, ưu đãi chính hãng' },
  { key: 'roar_world_atlas', name: 'ROAR Coffee World Atlas', focusVi: 'Văn hóa & vùng trồng cà phê thế giới' },
  { key: 'chuyen_ca_phe_viet', name: 'Chuyện Cà Phê Việt', focusVi: 'Di sản, nông hộ & bản sắc Phin Việt' },
  { key: 'roar_coffee_lab', name: 'ROAR Coffee Lab', focusVi: 'Khoa học rang xay, chiết xuất & công cụ' },
] as const;

export const SOCIAL_OS_SERIES = [
  { code: 'CJ', name: 'Coffee Journey', approvalRequired: true, autoPublishEnabled: false },
  { code: 'CWA', name: 'Coffee World Atlas', approvalRequired: true, autoPublishEnabled: false },
  { code: 'RWM', name: 'ROAR World Menu', approvalRequired: true, autoPublishEnabled: false },
  { code: 'RCF', name: 'ROAR Coffee Fast', approvalRequired: true, autoPublishEnabled: false },
  { code: 'J', name: 'ROAR Journal', approvalRequired: true, autoPublishEnabled: false },
  { code: 'RL', name: 'ROAR Coffee Lab', approvalRequired: true, autoPublishEnabled: false },
  { code: 'NP', name: 'ROAR Nutrition 360', approvalRequired: true, autoPublishEnabled: false },
] as const;

export interface DamAssetRecord {
  id: string;
  titleVi: string;
  assetType: 'product_image' | 'packaging' | 'banner' | 'brand_guideline';
  path: string;
  aspectRatio: string;
  version: string;
  usageRights: 'roar_owned_official';
  approvalStatus: 'approved';
}

export const VERIFIED_DAM_CATALOG: readonly DamAssetRecord[] = [
  { id: 'dam-roar-dam', titleVi: 'ROAR Đậm (Rang xay)', assetType: 'product_image', path: '/assets/roasted-ground/roar-dam-bold.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-roar-phin', titleVi: 'ROAR Phin (Rang xay)', assetType: 'product_image', path: '/assets/roasted-ground/roar-phin-heritage.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-roar-espresso', titleVi: 'ROAR Espresso', assetType: 'product_image', path: '/assets/roasted-ground/roar-espresso.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-roar-espresso-gold', titleVi: 'ROAR Espresso Gold', assetType: 'product_image', path: '/assets/roasted-ground/roar-espresso-gold.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-robusta-s18', titleVi: 'Hạt rang Robusta S18', assetType: 'product_image', path: '/assets/roasted-beans/robusta-s18.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-arabica-s18', titleVi: 'Hạt rang Arabica S18', assetType: 'product_image', path: '/assets/roasted-beans/arabica-s18.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-culi-s18', titleVi: 'Hạt rang Culi S18', assetType: 'product_image', path: '/assets/roasted-beans/culi-s18.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-robusta-s18-cbu', titleVi: 'Hạt rang Robusta S18 CBU', assetType: 'product_image', path: '/assets/roasted-beans/robusta-s18-cbu.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
  { id: 'dam-culi-s18-cbu', titleVi: 'Nhân xanh Culi S18 CBU', assetType: 'product_image', path: '/assets/green-beans/culi-cbu.jpg', aspectRatio: '3:4', version: 'v4.0', usageRights: 'roar_owned_official', approvalStatus: 'approved' },
];

export type AiAssistantModeKey =
  | 'barista'
  | 'customer'
  | 'sales'
  | 'marketing'
  | 'procurement'
  | 'production'
  | 'finance'
  | 'executive';

export interface AiAssistantModeSpec {
  key: AiAssistantModeKey;
  labelVi: string;
  requiredPermission: string;
  readOnly: true;
  canMutateData: false;
  canApproveTransactions: false;
  auditRequiredOnProposalAccept: true;
}

export const ROAR_AI_COMMAND_MODES: readonly AiAssistantModeSpec[] = [
  { key: 'barista', labelVi: 'Barista Assistant', requiredPermission: 'public', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'customer', labelVi: 'Customer Assistant', requiredPermission: 'public', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'sales', labelVi: 'Sales Assistant', requiredPermission: 'orders', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'marketing', labelVi: 'Marketing Assistant', requiredPermission: 'posts', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'procurement', labelVi: 'Procurement Assistant', requiredPermission: 'products', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'production', labelVi: 'Production Assistant', requiredPermission: 'products', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'finance', labelVi: 'Finance Assistant', requiredPermission: 'view_financial_reports', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
  { key: 'executive', labelVi: 'Executive Copilot', requiredPermission: 'overview', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true },
];
