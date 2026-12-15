export interface Tier1ThreeWayMatch {
  id: string;
  code: string;
  poCode: string;
  grnCode: string;
  invoiceCode: string;
  vendorName: string;
  poAmountVnd: number;
  grnAmountVnd: number;
  invoiceAmountVnd: number;
  variancePct: number;
  status: 'matched' | 'blocked_variance' | 'approved_override' | 'paid';
  note: string;
  updatedAt: string;
}

export interface Tier1RfqVendorQuote {
  vendorName: string;
  unitPriceVnd: number;
  leadDays: number;
  otifScore: number;
  warrantyMonths: number;
}

export interface Tier1RfqComparison {
  id: string;
  code: string;
  itemName: string;
  qty: number;
  unit: string;
  quotes: Tier1RfqVendorQuote[];
  selectedVendor?: string;
  status: 'open' | 'awarded';
}

export interface Tier1VendorScorecard {
  id: string;
  vendorName: string;
  onTimePct: number;
  inFullPct: number;
  defectPct: number;
  otifScore: number;
  totalSpendVnd: number;
  tier: 'strategic' | 'preferred' | 'watch';
}

export interface Tier1BudgetLine {
  id: string;
  department: string;
  costCenter: string;
  period: string;
  budgetVnd: number;
  actualVnd: number;
  committedVnd: number;
  hardBlockOnExceed: boolean;
}

export interface Tier1FixedAsset {
  id: string;
  code: string;
  name: string;
  category: string;
  acquisitionCostVnd: number;
  accumulatedDepVnd: number;
  usefulLifeMonths: number;
  monthlyDepVnd: number;
  lastDepMonth: string;
  status: 'active' | 'fully_depreciated';
}

export interface Tier1FxPosition {
  id: string;
  currency: 'USD' | 'EUR' | 'CNY' | 'SGD';
  balanceForeign: number;
  bookRateVnd: number;
  marketRateVnd: number;
  unrealizedGainLossVnd: number;
  lastRevaluedAt: string;
}

export interface Tier1WorkflowRule {
  id: string;
  name: string;
  triggerEntity: 'sales_order' | 'purchase_order' | 'expense' | 'inventory_lot';
  conditionSummary: string;
  actionSummary: string;
  escalationHours: number;
  approverRole: string;
  active: boolean;
  runsCount: number;
}

export interface Tier1CustomField {
  id: string;
  entity: 'customer' | 'product' | 'sales_order' | 'vendor';
  fieldKey: string;
  label: string;
  fieldType: 'text' | 'number' | 'select' | 'date' | 'boolean';
  required: boolean;
  options?: string[];
}

export interface Tier1WorkCenter {
  id: string;
  code: string;
  name: string;
  status: 'running' | 'idle' | 'maintenance';
  availabilityPct: number;
  performancePct: number;
  qualityPct: number;
  oeePct: number;
  currentMoCode?: string;
}

export interface Tier1ShopFloorOp {
  id: string;
  moCode: string;
  productName: string;
  workCenterCode: string;
  operationName: string;
  plannedQty: number;
  completedQty: number;
  scrapQty: number;
  plannedMinutes: number;
  actualMinutes: number;
  standardCostVnd: number;
  actualCostVnd: number;
  status: 'queued' | 'running' | 'paused' | 'done';
  operatorName: string;
}

export interface Tier1MarketplaceSettlement {
  id: string;
  channel: 'Shopee' | 'TikTok Shop' | 'Lazada' | 'GHN COD' | 'GHTK COD';
  batchCode: string;
  period: string;
  ordersCount: number;
  grossSalesVnd: number;
  platformFeeVnd: number;
  shippingVoucherVnd: number;
  returnDeductionVnd: number;
  netPayoutVnd: number;
  status: 'pending' | 'reconciled' | 'discrepancy';
}

export interface Tier1ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string;
  active: boolean;
}

export interface Tier1Webhook {
  id: string;
  url: string;
  event: 'order.created' | 'stock.low' | 'invoice.issued' | 'payment.vietqr';
  secretHint: string;
  active: boolean;
  lastStatus?: number;
  lastFiredAt?: string;
}

export interface Tier1RecurringContract {
  id: string;
  code: string;
  customerName: string;
  planTitle: string;
  billingCycle: 'monthly' | 'quarterly' | 'annual';
  amountVnd: number;
  nextInvoiceDate: string;
  autoRenew: boolean;
  status: 'active' | 'renewal_due' | 'paused';
  invoicesIssued: number;
}

export interface Tier1ProjectPnl {
  id: string;
  code: string;
  name: string;
  clientName: string;
  budgetRevenueVnd: number;
  billedRevenueVnd: number;
  laborHoursLogged: number;
  laborCostVnd: number;
  directExpenseVnd: number;
  progressPct: number;
  status: 'active' | 'at_risk' | 'completed';
}

export interface NexoTier1State {
  threeWayMatches: Tier1ThreeWayMatch[];
  rfqComparisons: Tier1RfqComparison[];
  vendorScorecards: Tier1VendorScorecard[];
  budgets: Tier1BudgetLine[];
  fixedAssets: Tier1FixedAsset[];
  fxPositions: Tier1FxPosition[];
  workflowRules: Tier1WorkflowRule[];
  customFields: Tier1CustomField[];
  workCenters: Tier1WorkCenter[];
  shopFloorOps: Tier1ShopFloorOp[];
  marketplaceSettlements: Tier1MarketplaceSettlement[];
  apiKeys: Tier1ApiKey[];
  webhooks: Tier1Webhook[];
  recurringContracts: Tier1RecurringContract[];
  projects: Tier1ProjectPnl[];
  updatedAt: string;
}
