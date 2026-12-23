/**
 * ROAR DOS 4.0 RC3 — Digital Ecosystem Registry (C07, C08, C09)
 *
 * Integrity upgrades:
 * - Social OS: 4 channels, 7 series, manual approval workflow, and formula-safe CSV export
 *   for future n8n / Postiz / Socivi handoff (zero auto-posting).
 * - DAM: real scanned summary of `public/assets` (206 files across 8 directories).
 *   Never marks usage rights or approval as confirmed just because a file exists.
 * - AI Command Center: 8 RBAC-scoped read-only assistant specs with explicit input/output schemas,
 *   allowed data scopes, audit policy, and honest configuration status.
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

export interface SocialContentDraft {
  id: string;
  channelKey: (typeof SOCIAL_OS_CHANNELS)[number]['key'];
  seriesCode: (typeof SOCIAL_OS_SERIES)[number]['code'];
  titleVi: string;
  captionVi: string;
  captionEn: string;
  imagePrompt: string;
  videoPrompt: string;
  mediaPath: string;
  scheduledDate: string;
  status: 'draft' | 'pending_review' | 'approved_manual_export' | 'rejected';
  brandValidated: boolean;
}

function escapeCsvCell(raw: string): string {
  const val = String(raw ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportSocialDraftsToCsv(drafts: readonly SocialContentDraft[]): string {
  const headers = [
    'id',
    'channel',
    'series',
    'scheduledDate',
    'status',
    'brandValidated',
    'titleVi',
    'captionVi',
    'captionEn',
    'imagePrompt',
    'videoPrompt',
    'mediaPath',
  ];
  const lines = [headers.join(',')];
  for (const d of drafts) {
    lines.push(
      [
        d.id,
        d.channelKey,
        d.seriesCode,
        d.scheduledDate,
        d.status,
        String(d.brandValidated),
        d.titleVi,
        d.captionVi,
        d.captionEn,
        d.imagePrompt,
        d.videoPrompt,
        d.mediaPath,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export interface DamAssetRecord {
  id: string;
  titleVi: string;
  assetType: 'product_image' | 'packaging' | 'banner' | 'brand_guideline';
  path: string;
  aspectRatio: string | null;
  version: string;
  mascotCode: string | null;
  usageRights: 'needs_rights_verification' | 'roar_owned_verified';
  approvalStatus: 'pending_review' | 'approved' | 'rejected';
}

/**
 * Real directory inventory scanned from `public/assets` on 2026-12-23 (206 total files).
 * File existence alone does NOT imply rights ownership or brand approval.
 */
export const DAM_ASSET_INVENTORY_SUMMARY = {
  scannedAt: '2026-12-23',
  totalFilesInPublicAssets: 206,
  groups: [
    { folder: 'aistudio', fileCount: 159, approvalStatus: 'pending_review' as const },
    { folder: 'journal', fileCount: 12, approvalStatus: 'pending_review' as const },
    { folder: 'green-beans', fileCount: 9, approvalStatus: 'pending_review' as const },
    { folder: 'roasted-ground', fileCount: 7, approvalStatus: 'pending_review' as const },
    { folder: 'vouchers', fileCount: 7, approvalStatus: 'pending_review' as const },
    { folder: 'roasted-beans', fileCount: 6, approvalStatus: 'pending_review' as const },
    { folder: 'pepper', fileCount: 4, approvalStatus: 'pending_review' as const },
    { folder: 'instant', fileCount: 2, approvalStatus: 'pending_review' as const },
  ],
} as const;

export const VERIFIED_DAM_CATALOG: readonly DamAssetRecord[] = [
  { id: 'dam-roar-dam', titleVi: 'ROAR Đậm (Rang xay)', assetType: 'product_image', path: '/assets/roasted-ground/roar-dam-bold.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: 'TIGER', usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-roar-phin', titleVi: 'ROAR Phin (Rang xay)', assetType: 'product_image', path: '/assets/roasted-ground/roar-phin-heritage.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: 'LION', usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-roar-espresso', titleVi: 'ROAR Espresso', assetType: 'product_image', path: '/assets/roasted-ground/roar-espresso.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: 'FOX', usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-roar-espresso-gold', titleVi: 'ROAR Espresso Gold', assetType: 'product_image', path: '/assets/roasted-ground/roar-espresso-gold.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: 'EAGLE', usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-robusta-s18', titleVi: 'Hạt rang Robusta S18', assetType: 'product_image', path: '/assets/roasted-beans/robusta-s18.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: null, usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-arabica-s18', titleVi: 'Hạt rang Arabica S18', assetType: 'product_image', path: '/assets/roasted-beans/arabica-s18.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: null, usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-culi-s18', titleVi: 'Hạt rang Culi S18', assetType: 'product_image', path: '/assets/roasted-beans/culi-s18.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: null, usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-robusta-s18-cbu', titleVi: 'Hạt rang Robusta S18 CBU', assetType: 'product_image', path: '/assets/roasted-beans/robusta-s18-cbu.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: null, usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
  { id: 'dam-culi-s18-cbu', titleVi: 'Nhân xanh Culi S18 CBU', assetType: 'product_image', path: '/assets/green-beans/culi-cbu.jpg', aspectRatio: null, version: 'v4.0-rc3', mascotCode: null, usageRights: 'needs_rights_verification', approvalStatus: 'pending_review' },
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
  allowedDataScope: readonly string[];
  inputSchemaSummary: string;
  outputSchemaSummary: string;
  readOnly: true;
  canMutateData: false;
  canApproveTransactions: false;
  auditRequiredOnProposalAccept: true;
  fallbackWithoutApiKey: 'rule_based_or_config_required';
}

export const ROAR_AI_COMMAND_MODES: readonly AiAssistantModeSpec[] = [
  { key: 'barista', labelVi: 'Barista Assistant', requiredPermission: 'public', allowedDataScope: ['public_catalog', 'brew_recipes'], inputSchemaSummary: '{ brewMethod, beanType, tasteGoal }', outputSchemaSummary: '{ recipe, tipsVi, disclaimer }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'customer', labelVi: 'Customer Assistant', requiredPermission: 'public', allowedDataScope: ['public_catalog', 'academy_content'], inputSchemaSummary: '{ tasteSurvey, question }', outputSchemaSummary: '{ recommendation, reasoningVi, skuLinks[] }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'sales', labelVi: 'Sales Assistant', requiredPermission: 'orders', allowedDataScope: ['crm_summary_no_pii', 'approved_price_lists'], inputSchemaSummary: '{ channel, volumeKg, question }', outputSchemaSummary: '{ proposalSummary, citations[] }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'marketing', labelVi: 'Marketing Assistant', requiredPermission: 'posts', allowedDataScope: ['brand_master', 'social_series'], inputSchemaSummary: '{ seriesCode, topic, language }', outputSchemaSummary: '{ draftCaption, brandCheckNotes[] }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'procurement', labelVi: 'Procurement Assistant', requiredPermission: 'products', allowedDataScope: ['inventory_positions', 'green_bean_specs'], inputSchemaSummary: '{ sku, horizonDays }', outputSchemaSummary: '{ reorderAnalysis, assumptions[] }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'production', labelVi: 'Production Assistant', requiredPermission: 'products', allowedDataScope: ['roast_profiles', 'bom_summary'], inputSchemaSummary: '{ batchCode, question }', outputSchemaSummary: '{ qaChecklist, warnings[] }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'finance', labelVi: 'Finance Assistant', requiredPermission: 'view_financial_reports', allowedDataScope: ['aggregated_ledger_readonly'], inputSchemaSummary: '{ period, metric }', outputSchemaSummary: '{ varianceNotes, dataFreshness }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
  { key: 'executive', labelVi: 'Executive Copilot', requiredPermission: 'overview', allowedDataScope: ['cockpit_kpi_aggregates'], inputSchemaSummary: '{ question, layer }', outputSchemaSummary: '{ briefVi, riskFlags[], sourceLayer }', readOnly: true, canMutateData: false, canApproveTransactions: false, auditRequiredOnProposalAccept: true, fallbackWithoutApiKey: 'rule_based_or_config_required' },
];
