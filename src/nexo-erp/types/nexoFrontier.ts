export interface FrontierCopilotDraft {
  id: string;
  prompt: string;
  actionType: 'purchase_order' | 'transfer_order' | 'margin_audit' | 'cash_alert' | 'budget_rebalance';
  title: string;
  summary: string;
  estimatedImpactVnd: number;
  confidencePct: number;
  lineItems: Array<{ code: string; label: string; qty: string; valueVnd: number }>;
  status: 'draft_waiting_approval' | 'approved_executed' | 'dismissed';
  createdAt: string;
  createdBy: string;
}

export interface FrontierOcrDocument {
  id: string;
  fileName: string;
  docType: 'vat_invoice' | 'delivery_note' | 'customs_sheet';
  vendorName: string;
  taxCode: string;
  invoiceNumber: string;
  issueDate: string;
  subtotalVnd: number;
  vatVnd: number;
  totalVnd: number;
  matchedPoCode: string;
  threeWayStatus: 'matched' | 'variance_detected' | 'pending_review';
  accountingEntry: string;
  extractedItems: Array<{ sku: string; name: string; qty: number; unitPriceVnd: number }>;
  scannedAt: string;
}

export interface FrontierProcessStage {
  id: string;
  flow: 'O2C' | 'P2P';
  stepOrder: number;
  name: string;
  avgHours: number;
  slaHours: number;
  volumeCount: number;
  conformancePct: number;
  bottleneckSeverity: 'ok' | 'warning' | 'critical';
}

export interface FrontierProcessBottleneck {
  id: string;
  flow: 'O2C' | 'P2P';
  title: string;
  branchOrTeam: string;
  delayHours: number;
  affectedDocs: number;
  bypassCount: number;
  recommendation: string;
  status: 'open' | 'resolved';
}

export interface FrontierEntityLedger {
  id: string;
  entityCode: string;
  entityName: string;
  role: 'holding' | 'retail_sub' | 'logistics_sub' | 'manufacturing_sub';
  revenueVnd: number;
  cogsVnd: number;
  opexVnd: number;
  intercompanySalesVnd: number;
  intercompanyArVnd: number;
  intercompanyApVnd: number;
}

export interface FrontierCashflowScenario {
  id: string;
  name: string;
  usdDeltaPct: number;
  cogsDeltaPct: number;
  newStoresCount: number;
  arDaysTarget: number;
  projectedEndCashVnd: number;
  projectedEbitdaMarginPct: number;
  breakEvenWeek: number;
  savedAt: string;
}

export interface FrontierDemandRecommendation {
  id: string;
  sku: string;
  productName: string;
  warehouseCode: string;
  currentStock: number;
  dynamicSafetyStock: number;
  forecast30dDemand: number;
  seasonalityFactor: number;
  leadTimeDays: number;
  suggestedAction: 'create_po' | 'inter_branch_transfer';
  suggestedQty: number;
  preferredVendorOrSource: string;
  estimatedCostVnd: number;
  status: 'recommended' | 'converted';
  convertedDocCode?: string;
}

export interface FrontierWarehouseBin {
  id: string;
  aisle: 'A' | 'B' | 'C' | 'D';
  rack: number;
  binCode: string;
  sku: string;
  productName: string;
  velocity: 'fast' | 'medium' | 'slow';
  occupancyPct: number;
  fefoDaysLeft: number;
  picksPerWeek: number;
  slottingOptimal: boolean;
}

export interface FrontierTraceabilityPassport {
  id: string;
  passportCode: string;
  productName: string;
  batchCode: string;
  qrPayloadUrl: string;
  rawMaterialLot: string;
  supplierName: string;
  productionMoCode: string;
  warehouseBin: string;
  customerDestination: string;
  co2KgPerUnit: number;
  totalUnits: number;
  issuedAt: string;
  certifications: string[];
}

export interface FrontierEsgEntry {
  id: string;
  scope: 'Scope 1' | 'Scope 2' | 'Scope 3';
  source: string;
  referenceDoc: string;
  co2Kg: number;
  offsetKg: number;
  month: string;
}

export interface FrontierBankReconciliationItem {
  id: string;
  bankRef: string;
  bankName: string;
  txDate: string;
  counterparty: string;
  amountVnd: number;
  matchedInvoices: string[];
  invoiceTotalVnd: number;
  bankFeeDiffVnd: number;
  matchConfidencePct: number;
  matchType: 'exact_vietqr' | 'multi_invoice_bundle' | 'fee_tolerance_match';
  status: 'suggested' | 'reconciled';
}

export interface FrontierEarlyPayOpportunity {
  id: string;
  vendorName: string;
  invoiceCode: string;
  invoiceAmountVnd: number;
  dueDate: string;
  daysEarly: number;
  discountPct: number;
  savingsVnd: number;
  annualizedAprPct: number;
  status: 'available' | 'captured';
}

export interface FrontierFraudAlert {
  id: string;
  code: string;
  category: 'po_split_evasion' | 'vendor_bank_change' | 'excess_discount' | 'negative_stock_spike';
  severity: 'critical' | 'high' | 'medium';
  title: string;
  actor: string;
  branch: string;
  amountAtRiskVnd: number;
  evidenceSummary: string;
  detectedAt: string;
  status: 'open' | 'frozen_blocked' | 'cleared_verified';
  auditHash: string;
}

export interface FrontierMobileApprovalCard {
  id: string;
  docCode: string;
  docType: 'PO' | 'Chi phí' | 'Chiết khấu' | 'Chuyển kho';
  requester: string;
  branch: string;
  amountVnd: number;
  summary: string;
  slaMinutesLeft: number;
  riskTag: 'safe' | 'attention';
  status: 'pending' | 'approved' | 'rejected';
  decidedAt?: string;
}

export interface FrontierOfflineQueueItem {
  id: string;
  deviceLabel: string;
  operator: string;
  actionType: 'barcode_pick' | 'gps_delivery_pod' | 'cycle_count';
  referenceCode: string;
  gpsCoords: string;
  capturedAt: string;
  status: 'queued_offline' | 'synced';
}

export interface NexoFrontierState {
  copilotDrafts: FrontierCopilotDraft[];
  ocrDocuments: FrontierOcrDocument[];
  processStages: FrontierProcessStage[];
  processBottlenecks: FrontierProcessBottleneck[];
  entities: FrontierEntityLedger[];
  intercompanyEliminatedAt: string | null;
  cashflowScenarios: FrontierCashflowScenario[];
  demandRecommendations: FrontierDemandRecommendation[];
  warehouseBins: FrontierWarehouseBin[];
  slottingPickDistanceSavedPct: number;
  traceabilityPassports: FrontierTraceabilityPassport[];
  esgEntries: FrontierEsgEntry[];
  bankReconciliations: FrontierBankReconciliationItem[];
  earlyPayOpportunities: FrontierEarlyPayOpportunity[];
  fraudAlerts: FrontierFraudAlert[];
  mobileApprovals: FrontierMobileApprovalCard[];
  offlineQueue: FrontierOfflineQueueItem[];
  updatedAt: string;
}
