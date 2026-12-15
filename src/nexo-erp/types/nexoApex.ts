export type ApexAgentDomain = 'finance' | 'inventory' | 'dms_sales' | 'risk_compliance';

export interface ApexAgentStep {
  id: string;
  agentName: string;
  domain: ApexAgentDomain;
  actionSummary: string;
  targetSystem: string;
  estimatedImpactVnd: number;
  status: 'planned' | 'executed' | 'cancelled';
}

export interface ApexVoiceSessionRun {
  id: string;
  transcript: string;
  inputMode: 'voice' | 'text';
  executiveReply: string;
  spokenBriefing: string;
  confidencePct: number;
  totalImpactVnd: number;
  steps: ApexAgentStep[];
  status: 'awaiting_confirmation' | 'executed' | 'cancelled';
  createdAt: string;
  createdBy: string;
}

export interface ApexDynamicPriceRule {
  id: string;
  sku: string;
  productName: string;
  branchScope: string;
  channel: 'POS' | 'B2B' | 'Grab/Shopee' | 'All';
  currentPriceVnd: number;
  costVnd: number;
  elasticityScore: number; // e.g. -1.45 means elastic demand
  fefoDaysLeft: number;
  demandVelocityPct: number; // vs 30d baseline
  recommendedPriceVnd: number;
  goldenHourWindow: string;
  suggestedPromoTag: string;
  projectedMarginDeltaPct: number;
  projectedRevenueLiftVnd: number;
  rationale: string;
  status: 'recommended' | 'published' | 'reverted';
  updatedAt: string;
}

export interface ApexShelfAuditRecord {
  id: string;
  storeName: string;
  dmsRepName: string;
  routeCode: string;
  planogramScorePct: number;
  facingCount: number;
  expectedFacings: number;
  shareOfShelfPct: number;
  outOfStockSkus: string[];
  competitorNotes: string;
  correctiveAction: string;
  imagePreviewName: string;
  auditedAt: string;
  status: 'needs_action' | 'verified_compliant';
}

export interface ApexIotAssetTelemetry {
  id: string;
  assetCode: string;
  assetName: string;
  branchName: string;
  category: 'espresso_machine' | 'cold_storage' | 'roaster' | 'pos_kiosk';
  healthScorePct: number;
  temperatureC: number;
  vibrationMmS: number;
  powerKw: number;
  predictedFailureDays: number | null;
  anomalyNote: string;
  status: 'healthy' | 'warning' | 'critical' | 'work_order_dispatched';
  lastTicketCode?: string;
  updatedAt: string;
}

export interface ApexEdiAsnShipment {
  id: string;
  asnCode: string;
  poCode: string;
  supplierName: string;
  ssccPalletCode: string;
  cartonCount: number;
  totalUnits: number;
  totalValueVnd: number;
  etaDate: string;
  carrierPlate: string;
  destinationWarehouse: string;
  status: 'supplier_confirmed' | 'in_transit' | 'received_wms';
  confirmedAt: string;
  receivedAt?: string;
}

export interface ApexContractNegotiation {
  id: string;
  supplierName: string;
  contractCode: string;
  annualVolumeVnd: number;
  currentTerms: string;
  aiCounterProposal: string;
  targetSavingsVnd: number;
  riskFlags: string[];
  status: 'draft_counter' | 'sent_to_supplier' | 'accepted';
  createdAt: string;
}

export interface ApexAbacPolicy {
  id: string;
  code: string;
  name: string;
  effect: 'allow' | 'deny' | 'step_up_2fa';
  roles: string[];
  branchScope: string;
  channelScope: string;
  maxOrderAmountVnd: number;
  allowedHoursStart: number;
  allowedHoursEnd: number;
  requireMfa: boolean;
  enabled: boolean;
  hitCount: number;
}

export interface ApexAbacSimulationResult {
  decision: 'ALLOW' | 'DENY' | 'STEP_UP_2FA';
  matchedPolicyCode: string;
  matchedPolicyName: string;
  reason: string;
  evaluatedAt: string;
}

export interface ApexSandboxBranch {
  id: string;
  branchName: string;
  purpose: string;
  sourceSnapshot: string;
  priceChangePct: number;
  promoBudgetDeltaVnd: number;
  projectedRevenueDeltaPct: number;
  projectedMarginDeltaPct: number;
  stockoutRiskPct: number;
  status: 'active_testing' | 'promoted_live' | 'discarded';
  createdBy: string;
  createdAt: string;
}

export interface NexoApexState {
  voiceSessions: ApexVoiceSessionRun[];
  dynamicPrices: ApexDynamicPriceRule[];
  shelfAudits: ApexShelfAuditRecord[];
  iotAssets: ApexIotAssetTelemetry[];
  ediShipments: ApexEdiAsnShipment[];
  contractNegotiations: ApexContractNegotiation[];
  abacPolicies: ApexAbacPolicy[];
  sandboxBranches: ApexSandboxBranch[];
  updatedAt: string;
}
