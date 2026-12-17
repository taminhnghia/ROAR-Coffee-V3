export type ErpIndustryPreset =
  | 'all'
  | 'retail_pos'
  | 'manufacturing'
  | 'fnb_restaurant'
  | 'service_agency';

export type ErpSubModuleId =
  | 'sales_fmcg'
  | 'warehouse_wms'
  | 'cash_treasury'
  | 'chain_ops'
  | 'retail_loyalty'
  | 'chain_finance'
  | 'store_ops'
  | 'omnichannel_tax'
  | 'dms_franchise'
  | 'power_governance'
  | 'enterprise_suite'
  | 'nexo_tier1_suite'
  | 'nexo_frontier_suite'
  | 'nexo_apex_suite'
  | 'nexo_horizon_suite'
  | 'mrp_qc'
  | 'accounting_gl'
  | 'procurement_rfq'
  | 'hrm_suite'
  | 'pos_restaurant'
  | 'rental'
  | 'fleet'
  | 'timesheet_budget'
  | 'discuss'
  | 'knowledge_lms'
  | 'events_surveys'
  | 'approvals'
  | 'esign'
  | 'maintenance'
  | 'planning_referrals'
  | 'docs_sheets_esg'
  | 'studio'
  | 'system_setup'
  | 'marketing_campaigns'
  | 'marketing_trade_promo'
  | 'marketing_content_social'
  | 'marketing_crm_leads'
  | 'executive_pro'
  | 'reports_hub'
  | 'roastery_pro_ops';

export interface ErpModulesConfig {
  preset: ErpIndustryPreset;
  disabledModules: string[];
  installedExtraApps?: string[];
  updatedAt: string;
}

// --- Gói A1: Manufacturing (MRP / BoM) & Quality Control (QC) ---
export interface ErpBomMaterial {
  id: string;
  materialSku: string;
  materialName: string;
  qtyPerUnit: number;
  unit: string;
  unitCostVnd: number;
}

export interface ErpBom {
  id: string;
  code: string;
  productSku: string;
  productName: string;
  laborCostPerUnitVnd: number;
  overheadCostPerUnitVnd: number;
  materials: ErpBomMaterial[];
  updatedAt: string;
}

export interface ErpManufacturingOrder {
  id: string;
  code: string;
  bomId: string;
  productName: string;
  productSku: string;
  plannedQty: number;
  producedQty: number;
  scrapQty: number;
  status: 'draft' | 'in_progress' | 'qc_pending' | 'done';
  unitCostVnd: number;
  totalCostVnd: number;
  assignee: string;
  dueDate: string;
  journalPosted?: boolean;
  createdAt: string;
}

export interface ErpQcCheck {
  id: string;
  code: string;
  referenceType: 'manufacturing' | 'purchase_receipt';
  referenceCode: string;
  itemName: string;
  inspectedQty: number;
  passedQty: number;
  failedQty: number;
  result: 'pass' | 'fail' | 'conditional';
  inspector: string;
  defectNotes: string;
  checkedAt: string;
}

// --- Gói A2: Double-Entry Accounting (TT200 / TT133) ---
export interface ErpGlAccount {
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  openingDebitVnd: number;
  openingCreditVnd: number;
}

export interface ErpJournalLine {
  accountCode: string;
  accountName: string;
  debitVnd: number;
  creditVnd: number;
  memo?: string;
}

export interface ErpJournalEntry {
  id: string;
  code: string;
  date: string;
  reference: string;
  source: 'manual' | 'sales' | 'purchase' | 'manufacturing' | 'payroll' | 'restaurant' | 'rental';
  description: string;
  lines: ErpJournalLine[];
  totalVnd: number;
  createdBy: string;
  createdAt: string;
}

// --- Gói A3: Procurement RFQ & 3-Way Matching ---
export interface ErpRfqVendorQuote {
  id: string;
  vendorName: string;
  unitPriceVnd: number;
  leadTimeDays: number;
  paymentTerms: string;
  selected: boolean;
}

export interface ErpPurchaseOrderLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  vatRatePct?: number;
  lineTotalVnd: number;
  contractPriceVnd?: number;
  note?: string;
}

export interface ErpRfqRecord {
  id: string;
  code: string;
  itemName: string;
  sku: string;
  requestedQty: number;
  unit: string;
  status: 'comparing' | 'po_issued' | 'received' | 'matched_paid';
  quotes: ErpRfqVendorQuote[];
  lines?: ErpPurchaseOrderLine[];
  vendorName?: string;
  warehouseId?: string;
  warehouseName?: string;
  paymentTerms?: string;
  expectedDate?: string;
  vatRatePct?: number;
  subtotalVnd?: number;
  taxVnd?: number;
  totalVnd?: number;
  buyerName?: string;
  referenceCode?: string;
  note?: string;
  poQty: number;
  poUnitPriceVnd: number;
  receivedQty: number;
  vendorBillQty: number;
  vendorBillAmountVnd: number;
  threeWayStatus: 'pending' | 'matched' | 'discrepancy';
  actualReceivedSubtotalVnd?: number;
  actualReceivedTaxVnd?: number;
  actualReceivedTotalVnd?: number;
  depositPaidVnd?: number;
  overpaidCreditVnd?: number;
  approvalCode?: string;
  journalCode?: string;
  warehouseTransferCode?: string;
  apCode?: string;
  createdAt: string;
}

// --- Gói A4: Comprehensive HRM (Leaves, Contracts, Recruitment, Appraisal) ---
export interface ErpLeaveRequest {
  id: string;
  employeeName: string;
  department: string;
  leaveType: 'annual' | 'sick' | 'unpaid' | 'business_trip';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  annualBalanceRemaining: number;
  reviewedBy?: string;
  createdAt: string;
}

export interface ErpEmployeeContract {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string;
  title: string;
  managerName: string;
  contractType: 'probation' | '1_year' | '3_year' | 'indefinite';
  startDate: string;
  endDate: string;
  baseSalaryVnd: number;
  annualLeaveQuota: number;
  annualLeaveUsed: number;
  status: 'active' | 'expiring_soon' | 'ended';
}

export interface ErpRecruitmentCandidate {
  id: string;
  fullName: string;
  phone: string;
  position: string;
  department: string;
  expectedSalaryVnd: number;
  stage: 'applied' | 'screening' | 'interview' | 'offer' | 'hired';
  interviewer: string;
  notes: string;
  createdAt: string;
}

export interface ErpAppraisal {
  id: string;
  employeeName: string;
  department: string;
  period: string;
  kpiScore: number;
  attitudeScore: number;
  teamworkScore: number;
  overallScore: number;
  reviewer: string;
  summary: string;
  createdAt: string;
}

// --- Gói B5: POS Restaurant / F&B ---
export interface ErpRestaurantOrderItem {
  id: string;
  name: string;
  qty: number;
  unitPriceVnd: number;
  kitchenSent: boolean;
  note?: string;
}

export interface ErpRestaurantTable {
  id: string;
  code: string;
  name: string;
  zone: string;
  seats: number;
  status: 'available' | 'occupied' | 'billing';
  guestCount: number;
  openedAt?: string;
  items: ErpRestaurantOrderItem[];
}

export interface ErpRestaurantMenuItem {
  id: string;
  name: string;
  category: string;
  priceVnd: number;
}

// --- Gói B6: Rental Management ---
export interface ErpRentalBooking {
  id: string;
  code: string;
  assetName: string;
  assetCode: string;
  customerName: string;
  customerPhone: string;
  startDate: string;
  endDate: string;
  ratePerDayVnd: number;
  totalRentalVnd: number;
  depositVnd: number;
  status: 'reserved' | 'checked_out' | 'returned' | 'cancelled';
  conditionNote: string;
  createdAt: string;
}

// --- Gói B7: Fleet Management ---
export interface ErpFleetVehicle {
  id: string;
  plateNumber: string;
  model: string;
  driverName: string;
  odometerKm: number;
  inspectionDueDate: string;
  insuranceDueDate: string;
  status: 'active' | 'maintenance' | 'idle';
  fuelCostMonthVnd: number;
  maintenanceCostMonthVnd: number;
}

export interface ErpFleetLog {
  id: string;
  vehicleId: string;
  plateNumber: string;
  type: 'fuel' | 'maintenance' | 'toll_parking' | 'inspection';
  date: string;
  odometerKm: number;
  amountVnd: number;
  note: string;
}

// --- Gói B8: Project Timesheet & Department Budgets ---
export interface ErpTimesheetEntry {
  id: string;
  projectName: string;
  taskTitle: string;
  employeeName: string;
  date: string;
  hours: number;
  hourlyCostVnd: number;
  billableRateVnd: number;
  billable: boolean;
}

export interface ErpDepartmentBudget {
  id: string;
  department: string;
  period: string;
  category: string;
  plannedVnd: number;
  actualVnd: number;
  ownerName: string;
}

// --- Gói C9: Internal Discuss ---
export interface ErpDiscussChannel {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface ErpDiscussMessage {
  id: string;
  channelId: string;
  senderName: string;
  senderRole: string;
  content: string;
  referenceTag?: string;
  createdAt: string;
}

// --- Gói C10: Knowledge Base (Wiki) & eLearning (LMS) ---
export interface ErpKnowledgeArticle {
  id: string;
  title: string;
  category: string;
  author: string;
  content: string;
  updatedAt: string;
}

export interface ErpLmsQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface ErpLmsCourse {
  id: string;
  title: string;
  department: string;
  durationMinutes: number;
  summary: string;
  lessons: string[];
  quiz: ErpLmsQuestion[];
  completions: Array<{
    employeeName: string;
    scorePct: number;
    passed: boolean;
    completedAt: string;
  }>;
}

// --- Gói C11: Events & Surveys ---
export interface ErpEventAttendee {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  ticketCode: string;
  checkedIn: boolean;
  checkedInAt?: string;
}

export interface ErpEventRecord {
  id: string;
  code: string;
  title: string;
  date: string;
  location: string;
  capacity: number;
  ticketPriceVnd: number;
  status: 'upcoming' | 'ongoing' | 'completed';
  attendees: ErpEventAttendee[];
}

export interface ErpSurveyQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface ErpSurveyRecord {
  id: string;
  title: string;
  audience: string;
  active: boolean;
  questions: ErpSurveyQuestion[];
  responses: Array<{
    id: string;
    respondentName: string;
    answers: Record<string, string>;
    submittedAt: string;
  }>;
  createdAt: string;
}

// --- Gói D12: Configurable Multi-Level Approvals & Revision Loop ---
export interface ErpApprovalWorkflowStep {
  level: number; // 1..4
  stepName: string;
  approverRole: string;
  slaHours: number;
  conditionMinVnd?: number;
  canRequestRevision?: boolean;
}

export interface ErpApprovalWorkflowRule {
  id: string;
  code: string;
  name: string;
  category: ErpApprovalRecord['category'] | 'all';
  minAmountVnd: number;
  maxAmountVnd?: number;
  active: boolean;
  autoPostJournal: boolean;
  allowRequesterEdit: boolean;
  description?: string;
  steps: ErpApprovalWorkflowStep[];
  updatedBy?: string;
  updatedAt: string;
}

export interface ErpApprovalStepInstance {
  level: number;
  stepName: string;
  approverRole: string;
  slaHours: number;
  status: 'waiting' | 'current' | 'approved' | 'revision_requested' | 'rejected' | 'skipped';
  actedBy?: string;
  actedAt?: string;
  note?: string;
}

export interface ErpApprovalRecord {
  id: string;
  code: string;
  category:
    | 'expense'
    | 'purchase'
    | 'payment'
    | 'travel'
    | 'hr_promotion'
    | 'contract'
    | 'asset_borrow';
  title: string;
  requesterName: string;
  department: string;
  amountVnd: number;
  neededByDate: string;
  description: string;
  approverLevel1: string;
  approverLevel2?: string;
  approverLevel3?: string;
  workflowId?: string;
  workflowName?: string;
  steps?: ErpApprovalStepInstance[];
  currentStepLevel?: number;
  revisionCount?: number;
  status: 'pending_l1' | 'pending_l2' | 'pending_l3' | 'needs_revision' | 'approved' | 'rejected';
  decisionNotes: Array<{
    actor: string;
    decision: 'approved' | 'rejected' | 'revision_requested' | 'edited';
    note: string;
    at: string;
  }>;
  journalPosted?: boolean;
  journalCode?: string;
  createdAt: string;
  updatedAt?: string;
}

// --- Gói D13: Electronic Signature (E-Sign) ---
export interface ErpESignDocument {
  id: string;
  code: string;
  title: string;
  docType: 'contract' | 'proposal' | 'nda' | 'hr_offer' | 'handover';
  counterpartyName: string;
  counterpartyEmail: string;
  content: string;
  status: 'pending' | 'signed' | 'declined';
  signatureDataUrl?: string;
  signedByName?: string;
  signedByTitle?: string;
  signedAt?: string;
  verificationHash?: string;
  createdBy: string;
  createdAt: string;
}

// --- Gói D14: Equipment Maintenance ---
export interface ErpMaintenanceEquipment {
  id: string;
  code: string;
  name: string;
  category: string;
  location: string;
  serialNumber: string;
  nextPreventiveDate: string;
  status: 'operational' | 'under_repair' | 'retired';
}

export interface ErpMaintenanceRequest {
  id: string;
  code: string;
  equipmentId: string;
  equipmentName: string;
  type: 'corrective' | 'preventive';
  priority: 'low' | 'normal' | 'urgent';
  issueSummary: string;
  technician: string;
  scheduledDate: string;
  estimatedCostVnd: number;
  stage: 'new' | 'in_progress' | 'done';
  approvalCode?: string;
  journalCode?: string;
  createdAt: string;
}

// --- Gói D15: Shift Planning & Employee Referrals ---
export interface ErpShiftPlan {
  id: string;
  employeeName: string;
  department: string;
  date: string;
  shiftType: 'morning' | 'afternoon' | 'evening' | 'full_day' | 'onsite';
  hours: number;
  roleNote: string;
  published: boolean;
}

export interface ErpReferralRecord {
  id: string;
  referrerName: string;
  candidateName: string;
  candidatePhone: string;
  position: string;
  stage: 'submitted' | 'interviewing' | 'hired' | 'not_fit';
  pointsEarned: number;
  rewardStatus: 'accumulating' | 'redeemed';
  createdAt: string;
}

// --- Gói D16: Documents, Spreadsheet & ESG ---
export interface ErpWorkspaceDocItem {
  id: string;
  folder: 'contracts' | 'finance' | 'hr' | 'operations';
  title: string;
  ownerName: string;
  fileType: 'pdf' | 'sheet' | 'doc' | 'spec';
  summary: string;
  externalUrl?: string;
  updatedAt: string;
}

export interface ErpSpreadsheetSheet {
  id: string;
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  updatedAt: string;
}

export interface ErpEsgMetric {
  id: string;
  pillar: 'E' | 'S' | 'G';
  metricName: string;
  unit: string;
  period: string;
  targetValue: number;
  actualValue: number;
  note: string;
}

// --- Gói D17: NEXO Studio (Custom App & Form Builder) ---
export interface ErpStudioField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'checkbox';
  options?: string[];
  required?: boolean;
}

export interface ErpStudioApp {
  id: string;
  name: string;
  description: string;
  fields: ErpStudioField[];
  records: Array<{
    id: string;
    values: Record<string, string | number | boolean>;
    createdBy: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export interface ErpActivityLog {
  id: string;
  module: ErpSubModuleId;
  recordCode: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface ErpRecordNote {
  id: string;
  module: ErpSubModuleId;
  recordId: string;
  recordCode: string;
  authorName: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface ErpScheduledActivity {
  id: string;
  module: ErpSubModuleId;
  recordId: string;
  recordCode: string;
  activityType: 'call' | 'email' | 'meeting' | 'todo';
  summary: string;
  dueDate: string;
  assigneeName: string;
  status: 'open' | 'done';
  completedAt?: string;
  createdBy: string;
  createdAt: string;
}

// --- Gói E: FMCG Distribution, Retail/F&B Chain, WMS FEFO & AR/AP Sub-Ledgers ---
export type ErpWarehouseTier =
  | 'central_hub'
  | 'dispatch_hub'
  | 'distribution_wh'
  | 'dropshipping_hub';

export interface ErpWarehouseSubLocation {
  id: string;
  code: string;
  name: string;
  usage: 'internal' | 'input' | 'output' | 'qc' | 'scrap' | 'transit';
  active: boolean;
}

export interface ErpWarehouseLocation {
  id: string;
  code: string;
  name: string;
  type: 'central_dc' | 'retail_store' | 'fnb_outlet' | 'cold_storage' | 'branch' | 'transit_hub';
  tier?: ErpWarehouseTier;
  parentWarehouseId?: string;
  parentWarehouseName?: string;
  region?: string;
  address: string;
  managerName: string;
  managerPhone?: string;
  phone?: string;
  city?: string;
  capacityUnits?: number;
  autoReplenishFromParent?: boolean;
  dropshipPartnerName?: string;
  active?: boolean;
  inboundSteps?: 1 | 2 | 3;
  outboundSteps?: 1 | 2 | 3;
  resupplyMode?: 'buy' | 'resupply_from_warehouse' | 'manufacture' | 'buy_and_resupply';
  resupplyFromWarehouseId?: string;
  resupplyFromWarehouseName?: string;
  linkedSalesChannel?: string;
  allowNegativeStock?: boolean;
  legalEntityName?: string;
  taxCode?: string;
  defaultWarehouseId?: string;
  businessLocationType?: 'headquarters' | 'branch' | 'store' | 'warehouse' | 'business_point';
  locations?: ErpWarehouseSubLocation[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ErpStockRoute {
  id: string;
  code: string;
  name: string;
  routeType: 'buy_to_wh' | 'wh_to_branch' | 'branch_to_customer' | 'mto_manufacture' | 'return_to_dc';
  sourceWarehouseId?: string;
  sourceLabel: string;
  destWarehouseId?: string;
  destLabel: string;
  steps: 1 | 2 | 3;
  triggerMode: 'manual' | 'min_stock_reorder' | 'on_sales_order';
  leadTimeDays: number;
  active: boolean;
  note?: string;
  updatedAt: string;
}

export interface ErpStockLot {
  id: string;
  sku: string;
  productName: string;
  category: 'fmcg_dry' | 'fmcg_beverage' | 'fnb_fresh' | 'packaging' | 'retail_goods';
  unit: string;
  warehouseId: string;
  warehouseName: string;
  lotNumber: string;
  mfgDate: string;
  expiryDate: string;
  nearExpiryDays: number;
  openingQty: number;
  qtyOnHand: number;
  unitCostVnd: number;
  minStockQty: number;
  sourceRef: string;
  updatedAt: string;
}

export interface ErpStockMove {
  id: string;
  code: string;
  date: string;
  type:
    | 'in_po'
    | 'out_so'
    | 'out_pos_fnb'
    | 'transfer_in'
    | 'transfer_out'
    | 'scrap_expiry'
    | 'adjustment';
  warehouseId: string;
  warehouseName: string;
  sku: string;
  productName: string;
  unit: string;
  lotNumber: string;
  expiryDate?: string;
  qtyIn: number;
  qtyOut: number;
  unitCostVnd: number;
  totalCostVnd: number;
  referenceCode: string;
  partnerName: string;
  actorName: string;
  note?: string;
  createdAt: string;
}

export interface ErpWarehouseTransferLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  demandQty: number;
  doneQty: number;
  unitCostVnd: number;
  lotNumber?: string;
  mfgDate?: string;
  expiryDate?: string;
  binCode?: string;
}

export interface ErpWarehouseTransfer {
  id: string;
  code: string;
  direction: 'inbound_po' | 'outbound_so' | 'internal_transfer';
  sourceDocType: 'po' | 'so' | 'replenishment' | 'pos_fnb';
  sourceDocId: string;
  sourceDocCode: string;
  partnerName: string;
  warehouseId: string;
  warehouseName: string;
  destWarehouseId?: string;
  destWarehouseName?: string;
  status: 'pending' | 'done' | 'cancelled';
  scheduledDate: string;
  validatedAt?: string;
  validatedBy?: string;
  journalCode?: string;
  priority?: 'normal' | 'urgent';
  carrierName?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  expectedDeliveryAddress?: string;
  lines: ErpWarehouseTransferLine[];
  note?: string;
  createdAt: string;
}

export interface ErpSalesOrderLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  bonusQty: number;
  unitPriceVnd: number;
  discountPct: number;
  lineTotalVnd: number;
}

export interface ErpSalesOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  customerCode?: string;
  deliveryAddress?: string;
  expectedDeliveryDate?: string;
  pricelistCode?: string;
  shippingMethod?: string;
  channel: 'distributor_gt' | 'supermarket_mt' | 'retail_store' | 'fnb_b2b';
  warehouseId: string;
  warehouseName: string;
  paymentTerms: 'immediate' | 'net_7' | 'net_15' | 'net_30';
  dueDate: string;
  lines: ErpSalesOrderLine[];
  subtotalVnd: number;
  discountVnd: number;
  vatRatePct?: number;
  taxVnd?: number;
  totalVnd: number;
  status: 'draft' | 'confirmed' | 'delivered' | 'paid' | 'cancelled';
  deliveryStatus: 'pending' | 'dispatched' | 'partial' | 'delivered';
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  deliveredQtyTotal?: number;
  orderedQtyTotal?: number;
  actualDeliveredTotalVnd?: number;
  depositPaidVnd?: number;
  overpaidRefundVnd?: number;
  warehouseTransferCode?: string;
  arCode?: string;
  revenueJournalCode?: string;
  cogsJournalCode?: string;
  salesRep: string;
  note?: string;
  createdAt: string;
}

export interface ErpDebtPayment {
  id: string;
  date: string;
  amountVnd: number;
  method: 'cash' | 'bank';
  journalCode: string;
  actor: string;
  note?: string;
}

export interface ErpDebtEntry {
  id: string;
  code: string;
  type: 'receivable' | 'payable';
  accountCode: '131' | '331';
  partnerName: string;
  partnerChannel?: string;
  sourceDocCode: string;
  sourceModule: 'sales_fmcg' | 'procurement_rfq' | 'pos_restaurant';
  issueDate: string;
  dueDate: string;
  totalAmountVnd: number;
  orderedAmountVnd?: number;
  depositAppliedVnd?: number;
  overpaidAmountVnd?: number;
  paidAmountVnd: number;
  remainingAmountVnd: number;
  status: 'open' | 'partial' | 'paid' | 'overdue';
  payments: ErpDebtPayment[];
  createdAt: string;
}

export interface ErpFnbRecipe {
  menuItemName: string;
  sellingPriceVnd?: number;
  station?: 'hot_kitchen' | 'bar' | 'bakery';
  ingredients: Array<{
    sku: string;
    materialName: string;
    qtyPerServing: number;
    unit: string;
  }>;
}

// --- Gói F: Két tiền mặt, Quỹ Thu Chi, Chốt ca & Nộp tiền Chuỗi Bán lẻ / F&B ---
export interface ErpCashVault {
  id: string;
  code: string;
  name: string;
  branchType: 'hq_safe' | 'retail_drawer' | 'fnb_drawer' | 'bank_account';
  warehouseId?: string;
  warehouseName?: string;
  accountCode: '111' | '112';
  custodianName: string;
  openingBalanceVnd: number;
  currentBalanceVnd: number;
  floatLimitVnd: number;
  bankName?: string;
  bankAccountNo?: string;
  bankAccountHolder?: string;
  bankBranch?: string;
  vietQrEnabled?: boolean;
  active: boolean;
  updatedAt: string;
}

export interface ErpCashTransaction {
  id: string;
  code: string;
  date: string;
  vaultId: string;
  vaultName: string;
  direction: 'in' | 'out';
  category:
    | 'receipt_sales'
    | 'receipt_ar'
    | 'payment_ap'
    | 'payment_expense'
    | 'remittance_out'
    | 'remittance_in'
    | 'shift_float'
    | 'variance_adj';
  amountVnd: number;
  balanceAfterVnd: number;
  counterpartyName: string;
  linkedDebtCode?: string;
  linkedDocCode?: string;
  journalCode?: string;
  shiftId?: string;
  paymentMethod: 'cash' | 'bank';
  description: string;
  actorName: string;
  createdAt: string;
}

export interface ErpCashDenominationLine {
  denomination: number;
  qty: number;
}

export interface ErpCashShift {
  id: string;
  code: string;
  vaultId: string;
  vaultName: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  status: 'open' | 'closed';
  openingFloatVnd: number;
  cashSalesInVnd: number;
  arCollectedVnd: number;
  cashOutExpenseVnd: number;
  remittedInShiftVnd: number;
  expectedCashVnd: number;
  countedCashVnd?: number;
  varianceVnd?: number;
  denominations?: ErpCashDenominationLine[];
  varianceJournalCode?: string;
  note?: string;
}

export interface ErpStoreRemittance {
  id: string;
  code: string;
  date: string;
  fromVaultId: string;
  fromVaultName: string;
  toVaultId: string;
  toVaultName: string;
  channel: 'hq_handover' | 'bank_deposit_cdm';
  bankRefCode?: string;
  amountVnd: number;
  submittedBy: string;
  submittedAt: string;
  status: 'pending_confirm' | 'confirmed' | 'rejected';
  confirmedBy?: string;
  confirmedAt?: string;
  journalCode?: string;
  note?: string;
  rejectReason?: string;
}

// --- Gói G (A): Vận hành Chuỗi F&B, Bếp KDS, Điều chuyển & Hao hụt ---
export interface ErpKdsTicketItem {
  id: string;
  name: string;
  qty: number;
  unitPriceVnd: number;
  note?: string;
  station: 'hot_kitchen' | 'bar' | 'bakery';
  done: boolean;
}

export interface ErpKdsTicket {
  id: string;
  code: string;
  branchId: string;
  branchName: string;
  tableLabel: string;
  channel: 'dine_in' | 'takeaway' | 'delivery';
  status: 'queued' | 'preparing' | 'ready' | 'served';
  items: ErpKdsTicketItem[];
  totalVnd: number;
  paidSplitCashVnd?: number;
  paidSplitBankVnd?: number;
  paidSplitVoucherVnd?: number;
  paymentStatus: 'unpaid' | 'split_paid' | 'paid';
  createdBy: string;
  createdAt: string;
  readyAt?: string;
  servedAt?: string;
}

export interface ErpBranchTransferLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  requestedQty: number;
  dispatchedQty: number;
  receivedQty: number;
  unitCostVnd: number;
}

export interface ErpBranchTransfer {
  id: string;
  code: string;
  date: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  status: 'requested' | 'in_transit' | 'received' | 'cancelled';
  requestedBy: string;
  dispatchedBy?: string;
  dispatchedAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  transitLossQty?: number;
  transitLossVnd?: number;
  note?: string;
  lines: ErpBranchTransferLine[];
  createdAt: string;
}

export interface ErpWastageRecord {
  id: string;
  code: string;
  date: string;
  warehouseId: string;
  warehouseName: string;
  sku: string;
  productName: string;
  unit: string;
  lotNumber: string;
  qty: number;
  unitCostVnd: number;
  totalLossVnd: number;
  reason: 'expired' | 'damaged' | 'kitchen_error' | 'end_of_day_discard' | 'inventory_shortage';
  note?: string;
  journalCode?: string;
  actorName: string;
  createdAt: string;
}

// --- Gói H (B): POS Bán lẻ Mã vạch, Khách hàng thân thiết, Voucher & Khuyến mãi ---
export interface ErpLoyaltyMember {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  tier: 'silver' | 'gold' | 'diamond';
  pointsBalance: number;
  lifetimeSpendVnd: number;
  visitCount: number;
  lastVisitAt: string;
  createdAt: string;
}

export interface ErpGiftVoucher {
  id: string;
  code: string;
  title: string;
  type: 'gift_card' | 'promo_voucher';
  faceValueVnd: number;
  remainingValueVnd: number;
  minOrderVnd: number;
  expiryDate: string;
  status: 'active' | 'redeemed' | 'expired';
  issuedTo?: string;
  journalCode?: string;
  createdAt: string;
}

export interface ErpPromoRule {
  id: string;
  code: string;
  name: string;
  branchId: string; // 'all' or warehouseId
  branchName: string;
  channel: 'all' | 'dine_in' | 'takeaway' | 'delivery' | 'retail_pos';
  ruleType: 'happy_hour_pct' | 'order_discount_pct' | 'combo_fixed' | 'buy_x_get_y';
  discountPct: number;
  fixedDiscountVnd: number;
  minOrderVnd: number;
  timeWindow?: string; // e.g. '14:00-17:00'
  active: boolean;
  usageCount: number;
  createdAt: string;
}

export interface ErpRetailReceiptLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  unitCostVnd: number;
  lineTotalVnd: number;
}

export interface ErpRetailReceipt {
  id: string;
  code: string;
  date: string;
  warehouseId: string;
  warehouseName: string;
  customerName: string;
  memberId?: string;
  promoCode?: string;
  voucherCode?: string;
  pointsRedeemed: number;
  pointsEarned: number;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  totalCogsVnd: number;
  paidCashVnd: number;
  paidBankVnd: number;
  paidVoucherVnd: number;
  status: 'completed' | 'returned';
  returnReason?: string;
  returnedAt?: string;
  journalCode?: string;
  cashierName: string;
  lines: ErpRetailReceiptLine[];
  createdAt: string;
}

// --- Gói I (C): Tái đặt hàng Min/Max, Tài sản Cố định & Khấu hao, Đối soát Ngân hàng & Tự động hóa ---
export interface ErpReorderRule {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  warehouseId: string;
  warehouseName: string;
  minQty: number;
  maxQty: number;
  preferredAction: 'po_supplier' | 'transfer_dc';
  supplierName: string;
  estimatedUnitCostVnd: number;
  active: boolean;
  lastTriggeredAt?: string;
  lastGeneratedDocCode?: string;
}

export interface ErpFixedAsset {
  id: string;
  code: string;
  name: string;
  category: 'kitchen_equipment' | 'pos_hardware' | 'refrigeration' | 'interior_fixture' | 'vehicle';
  branchId: string;
  branchName: string;
  purchaseDate: string;
  originalCostVnd: number;
  usefulLifeMonths: number;
  monthlyDeprVnd: number;
  accumulatedDeprVnd: number;
  netBookValueVnd: number;
  monthsDepreciated: number;
  status: 'active' | 'fully_depreciated' | 'disposed';
  lastDeprPeriod?: string;
}

export interface ErpBankReconLine {
  id: string;
  code: string;
  date: string;
  sourceChannel: 'bank_vcb' | 'bank_tcb' | 'grabfood' | 'shopeefood' | 'vietqr';
  branchId: string;
  branchName: string;
  referenceText: string;
  grossAmountVnd: number;
  platformFeeVnd: number;
  netAmountVnd: number;
  status: 'unmatched' | 'matched';
  matchedDocCode?: string;
  journalCode?: string;
  reconciledBy?: string;
  reconciledAt?: string;
  createdAt: string;
}

export type ErpAutomationTriggerType =
  | 'cash_over_float'
  | 'near_expiry_days'
  | 'low_stock_minmax'
  | 'high_food_cost'
  | 'so_amount_over'
  | 'so_discount_over'
  | 'overdue_ar_days';

export type ErpAutomationActionType =
  | 'notify_remit'
  | 'create_clearance_approval'
  | 'flag_reorder'
  | 'alert_manager'
  | 'create_l2_approval'
  | 'create_followup_task'
  | 'create_draft_rfq';

export interface ErpAutomationRule {
  id: string;
  name: string;
  triggerType: ErpAutomationTriggerType;
  thresholdValue: number;
  actionType: ErpAutomationActionType;
  description?: string;
  active: boolean;
  triggerCount: number;
  lastRunAt?: string;
  lastRunSummary?: string;
}

export interface ErpSuiteState {
  boms: ErpBom[];
  manufacturingOrders: ErpManufacturingOrder[];
  qcChecks: ErpQcCheck[];
  glAccounts: ErpGlAccount[];
  journalEntries: ErpJournalEntry[];
  rfqs: ErpRfqRecord[];
  leaveRequests: ErpLeaveRequest[];
  employeeContracts: ErpEmployeeContract[];
  candidates: ErpRecruitmentCandidate[];
  appraisals: ErpAppraisal[];
  restaurantTables: ErpRestaurantTable[];
  restaurantMenu: ErpRestaurantMenuItem[];
  rentals: ErpRentalBooking[];
  fleetVehicles: ErpFleetVehicle[];
  fleetLogs: ErpFleetLog[];
  timesheets: ErpTimesheetEntry[];
  budgets: ErpDepartmentBudget[];
  discussChannels: ErpDiscussChannel[];
  discussMessages: ErpDiscussMessage[];
  knowledgeArticles: ErpKnowledgeArticle[];
  lmsCourses: ErpLmsCourse[];
  events: ErpEventRecord[];
  surveys: ErpSurveyRecord[];
  stateVersion?: number;
  rbacCostMasked?: boolean;
  // Extended Enterprise Modules (Gói D)
  approvals?: ErpApprovalRecord[];
  approvalWorkflows?: ErpApprovalWorkflowRule[];
  esignDocs?: ErpESignDocument[];
  maintenanceEquipment?: ErpMaintenanceEquipment[];
  maintenanceRequests?: ErpMaintenanceRequest[];
  shiftPlans?: ErpShiftPlan[];
  referrals?: ErpReferralRecord[];
  workspaceDocs?: ErpWorkspaceDocItem[];
  spreadsheets?: ErpSpreadsheetSheet[];
  esgMetrics?: ErpEsgMetric[];
  studioApps?: ErpStudioApp[];
  activityLogs?: ErpActivityLog[];
  recordNotes?: ErpRecordNote[];
  scheduledActivities?: ErpScheduledActivity[];
  // FMCG, Retail Chain, F&B Chain, WMS FEFO & AR/AP Sub-Ledgers (Gói E)
  warehouses?: ErpWarehouseLocation[];
  stockLots?: ErpStockLot[];
  stockMoves?: ErpStockMove[];
  warehouseTransfers?: ErpWarehouseTransfer[];
  salesOrders?: ErpSalesOrder[];
  debtEntries?: ErpDebtEntry[];
  fnbRecipes?: ErpFnbRecipe[];
  // Cash Vaults, Petty Cash, Cashier Shifts & Store Remittances (Gói F)
  cashVaults?: ErpCashVault[];
  cashTransactions?: ErpCashTransaction[];
  cashShifts?: ErpCashShift[];
  storeRemittances?: ErpStoreRemittance[];
  // Chain Operations: KDS, Inter-branch Transfers, Wastage (Gói G)
  kdsTickets?: ErpKdsTicket[];
  branchTransfers?: ErpBranchTransfer[];
  wastageRecords?: ErpWastageRecord[];
  // Retail POS, Loyalty, Vouchers & Promotions (Gói H)
  loyaltyMembers?: ErpLoyaltyMember[];
  giftVouchers?: ErpGiftVoucher[];
  promoRules?: ErpPromoRule[];
  retailReceipts?: ErpRetailReceipt[];
  // Chain Finance: Min/Max Reordering, Fixed Assets, Bank/App Reconciliation & Automation (Gói I)
  reorderRules?: ErpReorderRule[];
  fixedAssets?: ErpFixedAsset[];
  bankReconciliations?: ErpBankReconLine[];
  automationRules?: ErpAutomationRule[];
  // Store Ops: Cycle Count Stocktake & Shift SOP Audits (Gói J)
  stocktakes?: ErpStocktake[];
  sopChecklists?: ErpSopChecklist[];
  // Omnichannel Delivery Hub & VAT e-Invoices (Gói K)
  deliveryOrders?: ErpDeliveryOrder[];
  vatInvoices?: ErpVatInvoice[];
  purchaseVatInvoices?: ErpPurchaseVatInvoice[];
  vatSettlements?: ErpVatSettlementRecord[];
  stockRoutes?: ErpStockRoute[];
  // FMCG DMS Routes & Franchise/Credit Limit Contracts (Gói L)
  dmsRoutes?: ErpDmsRoute[];
  franchiseContracts?: ErpFranchiseContract[];
  // Branch-Scoped RBAC & Accounting Period Locks (Gói M)
  branchScopes?: ErpBranchScopeRule[];
  accountingPeriods?: ErpAccountingPeriod[];
  // Deep Purchasing & Sales Pro (Gói N)
  purchaseRequisitions?: ErpPurchaseRequisition[];
  vendorPricelists?: ErpVendorPricelist[];
  purchaseReturns?: ErpPurchaseReturn[];
  landedCosts?: ErpLandedCost[];
  salesQuotations?: ErpSalesQuotation[];
  salesPricelists?: ErpSalesPricelist[];
  salesReturns?: ErpSalesReturn[];
  salesCommissionRules?: ErpSalesCommissionRule[];
  // Deep WMS & Accounting TT200/TT133 Pro (Gói O)
  warehouseBins?: ErpWarehouseBin[];
  uomConversions?: ErpUomConversion[];
  stockReservations?: ErpStockReservation[];
  wavePicks?: ErpWavePick[];
  paymentRuns?: ErpPaymentRun[];
  prepaidExpenses?: ErpPrepaidExpense[];
  employeeAdvances?: ErpEmployeeAdvance[];
  periodClosings?: ErpPeriodClosing[];
  // Gói P: Product Catalog, Channel Pricing/Margin, Order Templates, Deposits, Cost Allocation & Margin Targets
  productCatalog?: ErpProductMaster[];
  channelPriceConfigs?: ErpChannelPriceConfig[];
  orderTemplates?: ErpOrderTemplate[];
  orderDeposits?: ErpOrderDeposit[];
  costAllocationPools?: ErpCostAllocationPool[];
  marginTargetRules?: ErpMarginTargetRule[];
  // Gói Q: Enterprise Suite (Rebate/Trade ROI, Risk Guardrails, Lot Recall RMA, Budget Control, Diff Audit Trail, Granular RBAC)
  rebatePrograms?: ErpRebateProgram[];
  guardrailRules?: ErpGuardrailRule[];
  lotRecalls?: ErpLotRecallRecord[];
  budgetControlPlans?: ErpBudgetControlPlan[];
  auditDiffLogs?: ErpAuditDiffEntry[];
  rolePermissions?: ErpRolePermissionMatrix[];
  // Gói R: Free Delivery Route/Distance Optimizer, POD Order Completion, Admin COD Remittance, Debt Reminders & Branch Cash Chain Audits
  deliveryTrips?: ErpDeliveryTrip[];
  adminCodRemittances?: ErpAdminCodRemittance[];
  debtReminders?: ErpDebtReminderLog[];
  branchCashAudits?: ErpBranchCashAuditRecord[];
  // Gói S: Odoo-Grade Synced Employee HR Profiles (Member + 34 Company Accounts)
  employeeProfiles?: ErpEmployeeProfile[];
  // Gói T: Master Setup & Zero-Start Configuration (Connected across all modules)
  zeroInitialized?: boolean;
  masterSetup?: ErpMasterSetupConfig;
  // Gói U: Dedicated Marketing Suite (4 Modules)
  marketingCampaigns?: ErpMarketingCampaign[];
  marketingTradePrograms?: ErpMarketingTradeProgram[];
  marketingContents?: ErpMarketingContentItem[];
  marketingLeads?: ErpMarketingLead[];
  // Gói V: QR Code & GPS Geofencing Workplace Attendance
  attendanceLocations?: ErpAttendanceLocation[];
  attendanceRecords?: ErpAttendanceRecord[];
  // Gói W: Company Branches & Business Locations Master Configuration
  businessBranches?: ErpBusinessBranch[];
}

export interface ErpModuleSetupBinding {
  moduleId: ErpSubModuleId;
  enabled: boolean;
  defaultBranchId?: string;
  defaultWarehouseId?: string;
  secondaryWarehouseId?: string;
  defaultCashVaultId?: string;
  defaultBankVaultId?: string;
  defaultOwnerEmployeeCode?: string;
  defaultVatPct?: number;
  stockValuationMethod?: 'FEFO' | 'FIFO' | 'AVG';
  autoPostJournal?: boolean;
  autoDeductStock?: boolean;
  requireApprovalAboveVnd?: number;
  docPrefix?: string;
  notes?: string;
  updatedAt: string;
}

export interface ErpMasterSetupVariables {
  companyName: string;
  companyShortName: string;
  companyLogoUrl?: string;
  taxCode: string;
  hotline: string;
  email: string;
  address: string;
  website?: string;
  currency: 'VND' | 'USD';
  defaultVatPct: number;
  accountingStandard: 'TT200' | 'TT133';
  fiscalYearStart: string;
  inventoryMethod: 'FEFO' | 'FIFO' | 'AVG';
  defaultMinStockQty: number;
  nearExpiryAlertDays: number;
  autoApprovalLimitVnd: number;
  docPrefixes: {
    salesOrder: string;
    purchaseOrder: string;
    stockIn: string;
    stockOut: string;
    cashReceipt: string;
    cashPayment: string;
    journal: string;
  };
  updatedAt: string;
}

export interface ErpMasterSetupConfig {
  variables: ErpMasterSetupVariables;
  moduleBindings: Partial<Record<ErpSubModuleId, ErpModuleSetupBinding>>;
  lastZeroResetAt?: string;
  updatedAt: string;
}

// --- Gói J: Store Ops (Cycle Count Stocktake & SOP Shift Checklists) ---
export interface ErpStocktakeLine {
  lotId: string;
  sku: string;
  productName: string;
  lotCode: string;
  expiryDate?: string;
  unit: string;
  systemQty: number;
  countedQty: number;
  diffQty: number;
  unitCostVnd: number;
  varianceVnd: number;
}

export interface ErpStocktake {
  id: string;
  code: string;
  date: string;
  warehouseId: string;
  warehouseName: string;
  status: 'counting' | 'approved' | 'cancelled';
  lines: ErpStocktakeLine[];
  totalShortageVnd: number;
  totalSurplusVnd: number;
  netVarianceVnd: number;
  countedBy: string;
  approvedBy?: string;
  approvedAt?: string;
  journalCode?: string;
  note?: string;
  createdAt: string;
}

export interface ErpSopCheckItem {
  id: string;
  label: string;
  category: 'opening' | 'hygiene' | 'cold_chain' | 'cash_pos' | 'closing';
  checked: boolean;
  readingValue?: string;
  note?: string;
}

export interface ErpSopChecklist {
  id: string;
  code: string;
  date: string;
  branchId: string;
  branchName: string;
  shiftType: 'open_shift' | 'food_safety' | 'close_shift';
  items: ErpSopCheckItem[];
  scorePct: number;
  status: 'in_progress' | 'submitted' | 'verified';
  staffName: string;
  verifiedBy?: string;
  verifiedAt?: string;
  note?: string;
  createdAt: string;
}

// --- Gói K: Omnichannel Delivery Hub & Electronic VAT Invoices ---
export interface ErpDeliveryOrderLine {
  sku: string;
  itemName: string;
  qty: number;
  unitPriceVnd: number;
  modifiers?: string;
}

export interface ErpDeliveryOrder {
  id: string;
  code: string;
  channel: 'grabfood' | 'shopeefood' | 'befood' | 'web_app';
  externalOrderCode: string;
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  driverName?: string;
  driverPlate?: string;
  lines: ErpDeliveryOrderLine[];
  grossTotalVnd: number;
  commissionPct: number;
  commissionFeeVnd: number;
  netPayoutVnd: number;
  status: 'new' | 'preparing' | 'driver_pickup' | 'completed' | 'cancelled';
  kdsTicketCode?: string;
  reconCode?: string;
  createdAt: string;
  completedAt?: string;
}

export interface ErpVatInvoiceLine {
  sku: string;
  description: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  subtotalVnd: number;
}

export interface ErpVatInvoice {
  id: string;
  serialNo: string;
  invoiceNumber: string;
  cqtCode: string;
  issueDate: string;
  period: string;
  sourceDocCode?: string;
  sourceType: 'sales_order' | 'retail_pos' | 'manual';
  branchId: string;
  branchName: string;
  buyerName: string;
  buyerTaxCode: string;
  buyerAddress: string;
  buyerEmail?: string;
  lines: ErpVatInvoiceLine[];
  subtotalVnd: number;
  vatRatePct: 0 | 5 | 8 | 10;
  vatAmountVnd: number;
  totalVnd: number;
  status: 'issued' | 'cancelled';
  journalCode?: string;
  issuedBy: string;
  createdAt: string;
}

// --- Gói L: FMCG DMS Routes & Franchise/Credit Limit Management ---
export interface ErpDmsOutletVisit {
  id: string;
  outletCode: string;
  outletName: string;
  channel: 'GT' | 'MT' | 'HORECA';
  address: string;
  phone: string;
  status: 'planned' | 'checked_in' | 'ordered' | 'skipped';
  shelfStockQty?: number;
  orderCode?: string;
  orderTotalVnd?: number;
  checkedInAt?: string;
  note?: string;
}

export interface ErpDmsRoute {
  id: string;
  code: string;
  routeName: string;
  dayOfWeek: 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7';
  salesRepName: string;
  warehouseId: string;
  date: string;
  visits: ErpDmsOutletVisit[];
  createdAt: string;
}

export interface ErpFranchiseContract {
  id: string;
  code: string;
  partnerName: string;
  partnerType: 'franchise' | 'distributor_gt' | 'key_account_mt';
  taxCode: string;
  contactName: string;
  phone: string;
  branchOrRegion: string;
  creditLimitVnd: number;
  creditDays: number;
  creditLocked: boolean;
  royaltyPct: number;
  monthlyReportedRevenueVnd: number;
  rebateTargetVnd: number;
  rebatePct: number;
  lastSettledPeriod?: string;
  status: 'active' | 'warning' | 'suspended';
  createdAt: string;
}

// --- Gói M: Branch-Scoped RBAC & Accounting Period Lock ---
export interface ErpBranchScopeRule {
  id: string;
  memberLabel: string;
  roleScope: 'chain_admin' | 'store_manager' | 'cashier_pos' | 'warehouse_keeper' | 'accountant';
  allowedWarehouseIds: string[];
  allowedVaultIds: string[];
  canApproveStocktake: boolean;
  canIssueVat: boolean;
  canOverrideCreditLimit: boolean;
  active: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface ErpAccountingPeriod {
  id: string;
  period: string; // YYYY-MM
  label: string;
  status: 'open' | 'locked';
  lockedBy?: string;
  lockedAt?: string;
  note?: string;
}

// --- Gói N: Deep Purchasing & Sales Pro ---
export interface ErpPurchaseRequisition {
  id: string;
  code: string;
  date: string;
  branchId: string;
  branchName: string;
  requesterName: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  estimatedUnitPriceVnd: number;
  neededByDate: string;
  urgency: 'normal' | 'urgent';
  status: 'pending' | 'approved' | 'consolidated' | 'rejected';
  approvedBy?: string;
  consolidatedPoCode?: string;
  note?: string;
  createdAt: string;
}

export interface ErpVendorPricelist {
  id: string;
  code: string;
  vendorName: string;
  sku: string;
  productName: string;
  unit: string;
  minQty: number;
  contractPriceVnd: number;
  leadTimeDays: number;
  validFrom: string;
  validTo: string;
  active: boolean;
  note?: string;
}

export interface ErpPurchaseReturn {
  id: string;
  code: string;
  date: string;
  poCode: string;
  vendorName: string;
  warehouseId: string;
  warehouseName: string;
  sku: string;
  productName: string;
  unit: string;
  returnQty: number;
  unitCostVnd: number;
  vatRatePct: 0 | 5 | 8 | 10;
  totalDebitNoteVnd: number;
  reason: 'quality_defect' | 'short_expiry' | 'wrong_item' | 'damaged_transit';
  journalCode?: string;
  actorName: string;
  createdAt: string;
}

export interface ErpLandedCostAllocation {
  lotId: string;
  sku: string;
  lotNumber: string;
  productName: string;
  qtyOnHand: number;
  allocatedCostVnd: number;
  newUnitCostVnd: number;
}

export interface ErpLandedCost {
  id: string;
  code: string;
  date: string;
  poCode: string;
  costType: 'freight' | 'handling' | 'inspection' | 'import_duty';
  vendorName: string;
  splitMethod: 'by_value' | 'by_qty';
  totalCostVnd: number;
  allocations: ErpLandedCostAllocation[];
  journalCode?: string;
  actorName: string;
  createdAt: string;
}

export interface ErpSalesQuotationLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  bonusQty: number;
  unitPriceVnd: number;
  discountPct: number;
  lineTotalVnd: number;
}

export interface ErpSalesQuotation {
  id: string;
  code: string;
  date: string;
  validUntil: string;
  customerName: string;
  customerPhone: string;
  channel: ErpSalesOrder['channel'];
  warehouseId: string;
  warehouseName: string;
  paymentTerms: ErpSalesOrder['paymentTerms'];
  lines: ErpSalesQuotationLine[];
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  status: 'draft' | 'sent' | 'converted' | 'expired';
  convertedSoCode?: string;
  salesRep: string;
  note?: string;
  createdAt: string;
}

export interface ErpSalesPricelist {
  id: string;
  code: string;
  name: string;
  channel: ErpSalesOrder['channel'] | 'all';
  sku: string;
  productName: string;
  minQty: number;
  tierUnitPriceVnd: number;
  discountPct: number;
  buyQtyForBonus: number;
  bonusQty: number;
  validFrom: string;
  validTo: string;
  active: boolean;
}

export interface ErpSalesReturn {
  id: string;
  code: string;
  date: string;
  soCode: string;
  customerName: string;
  warehouseId: string;
  warehouseName: string;
  sku: string;
  productName: string;
  unit: string;
  returnQty: number;
  unitPriceVnd: number;
  unitCostVnd: number;
  creditNoteVnd: number;
  disposition: 'restock' | 'scrap';
  reason: 'customer_change' | 'damaged' | 'near_expiry' | 'wrong_delivery';
  journalCode?: string;
  actorName: string;
  createdAt: string;
}

export interface ErpSalesCommissionRule {
  id: string;
  salesRep: string;
  channel: ErpSalesOrder['channel'] | 'all';
  commissionPct: number;
  monthlyTargetVnd: number;
  bonusOverTargetPct: number;
  active: boolean;
}

// --- Gói O: Deep WMS & Accounting TT200/TT133 Pro ---
export interface ErpWarehouseBin {
  id: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  zoneType: 'frozen_18' | 'chilled_4' | 'ambient_rack' | 'qc_hold' | 'damaged_scrap';
  temperatureRange: string;
  capacityQty: number;
  currentQty: number;
  assignedSkus: string[];
  putawayCategory: 'fmcg_dry' | 'fmcg_beverage' | 'fnb_fresh' | 'packaging' | 'retail_goods';
}

export interface ErpUomConversion {
  id: string;
  sku: string;
  productName: string;
  parentUnit: string;
  childUnit: string;
  factor: number; // 1 parentUnit = factor childUnit
  childSku?: string;
  active: boolean;
}

export interface ErpStockReservation {
  id: string;
  code: string;
  date: string;
  soCode: string;
  customerName: string;
  warehouseId: string;
  warehouseName: string;
  sku: string;
  productName: string;
  unit: string;
  reservedQty: number;
  status: 'active' | 'fulfilled' | 'released';
  createdBy: string;
  createdAt: string;
}

export interface ErpWavePickItem {
  sku: string;
  productName: string;
  unit: string;
  binCode: string;
  totalDemandQty: number;
  pickedQty: number;
}

export interface ErpWavePick {
  id: string;
  code: string;
  date: string;
  warehouseId: string;
  warehouseName: string;
  pickerName: string;
  transferCodes: string[];
  items: ErpWavePickItem[];
  status: 'open' | 'completed';
  completedAt?: string;
  createdAt: string;
}

export interface ErpPaymentRun {
  id: string;
  code: string;
  date: string;
  vaultId: string;
  vaultName: string;
  paymentMethod: 'bank' | 'cash';
  debtCodes: string[];
  partnerCount: number;
  totalAmountVnd: number;
  status: 'draft' | 'executed';
  journalCode?: string;
  createdBy: string;
  executedBy?: string;
  executedAt?: string;
  note?: string;
  createdAt: string;
}

export interface ErpPrepaidExpense {
  id: string;
  code: string;
  title: string;
  branchId: string;
  branchName: string;
  expenseAccountCode: '641' | '642';
  startDate: string;
  totalAmountVnd: number;
  totalMonths: number;
  monthlyAmountVnd: number;
  monthsAmortized: number;
  remainingAmountVnd: number;
  lastAmortizedPeriod?: string;
  status: 'active' | 'completed';
  createdAt: string;
}

export interface ErpEmployeeAdvance {
  id: string;
  code: string;
  date: string;
  employeeName: string;
  department: string;
  purpose: string;
  vaultId: string;
  advanceAmountVnd: number;
  actualSpentVnd?: number;
  refundOrTopupVnd?: number; // >0 employee refunds cash, <0 company tops up
  status: 'open' | 'settled';
  advanceJournalCode?: string;
  settleJournalCode?: string;
  settledAt?: string;
  settledBy?: string;
  createdAt: string;
}

export interface ErpPeriodClosing {
  id: string;
  period: string; // YYYY-MM
  closedAt: string;
  closedBy: string;
  totalRevenueVnd: number;
  revenueDeductionsVnd: number;
  totalCogsVnd: number;
  totalOpexVnd: number;
  netProfitVnd: number;
  closingJournalCode: string;
  lockedPeriod: boolean;
}

// --- Gói P: Master Product Catalog, Channel Pricing/Margin, Order Templates & Deposits ---
export type ErpProductType = 'storable_lot' | 'consumable' | 'service';

export type ErpProductSalesChannel = 'erp_fmcg' | 'pos_fnb' | 'pos_retail';

export interface ErpProductMaster {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  nameEn?: string;
  brand?: string;
  catalogGroup?: string;
  catalogGroupKey?: string;
  subCategory?: string;
  variantLabel?: string;
  originRegion?: string;
  priceUsd?: number;
  imageUrl?: string;
  catalogStatus?: 'active' | 'configurable_on_request';
  productType: ErpProductType;
  category: 'fmcg_dry' | 'fmcg_beverage' | 'fnb_fresh' | 'packaging' | 'retail_goods' | 'service_fee';
  unit: string;
  standardCostVnd: number;
  baseListPriceVnd: number;
  defaultVatPct: 0 | 5 | 8 | 10;
  minStockQty: number;
  shelfLifeDays: number;
  trackLots: boolean;
  defaultVendor: string;
  description?: string;
  // Multi-channel distribution setup (ERP B2B, POS F&B, POS Retail Chain — linkable across all 3)
  salesChannels?: ErpProductSalesChannel[];
  posFnbPriceVnd?: number;
  posFnbCategory?: 'Món chính' | 'Khai vị' | 'Đồ uống' | 'Tráng miệng' | 'Combo';
  posFnbStation?: 'bar' | 'hot_kitchen' | 'dessert';
  posFnbPrepMinutes?: number;
  posFnbModifiersText?: string;
  posRetailPriceVnd?: number;
  posRetailCategory?: string;
  posRetailShelfTag?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ErpPricingChannelKey =
  | 'distributor_gt'
  | 'supermarket_mt'
  | 'retail_store'
  | 'fnb_b2b'
  | 'vip_wholesale'
  | 'online_omnichannel';

export interface ErpChannelPriceConfig {
  id: string;
  channel: ErpPricingChannelKey;
  label: string;
  customerSegment: string;
  pricingMode: 'markup_on_cost' | 'target_margin' | 'discount_from_list';
  ratePct: number;
  minMarginFloorPct: number;
  maxDiscountPct: number;
  defaultPaymentTerms: 'immediate' | 'net_7' | 'net_15' | 'net_30';
  active: boolean;
  updatedAt: string;
}

export interface ErpOrderTemplateLine {
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  bonusQty?: number;
  unitPriceVnd: number;
  discountPct?: number;
}

export interface ErpOrderTemplate {
  id: string;
  code: string;
  name: string;
  docType: 'sales_order' | 'purchase_order';
  partnerName: string;
  channel?: ErpSalesOrder['channel'];
  warehouseId: string;
  paymentTerms: 'immediate' | 'net_7' | 'net_15' | 'net_30';
  vatRatePct: number;
  lines: ErpOrderTemplateLine[];
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface ErpOrderDeposit {
  id: string;
  code: string;
  date: string;
  docType: 'so' | 'po';
  docId: string;
  docCode: string;
  partnerName: string;
  amountVnd: number;
  method: 'cash' | 'bank';
  vaultId?: string;
  journalCode: string;
  debtCode?: string;
  actorName: string;
  note?: string;
  createdAt: string;
}

export type ErpCostAllocationMethod = 'by_revenue' | 'by_cogs' | 'by_qty' | 'by_orders' | 'fixed_pct';

export interface ErpCostAllocationPool {
  id: string;
  code: string;
  name: string;
  costGroup: 'rent_utilities' | 'payroll_ops' | 'logistics_shipping' | 'marketing_platform' | 'admin_overhead';
  period: string; // YYYY-MM
  amountVnd: number;
  allocationMethod: ErpCostAllocationMethod;
  dimension: 'channel' | 'product_type';
  fixedWeights?: Record<string, number>;
  sourceRef?: string;
  note?: string;
  active: boolean;
  updatedAt: string;
}

export interface ErpMarginTargetRule {
  id: string;
  dimension: 'channel' | 'product_type';
  targetKey: string;
  label: string;
  targetGrossMarginPct: number;
  floorGrossMarginPct: number;
  targetNetMarginPct: number;
  floorNetMarginPct: number;
  maxOpexRatioPct: number;
  updatedAt: string;
}

// --- Gói Q: Enterprise ERP Suite (Forecast, Period Lock, Rebate/Guardrails, Lot Recall, Budget Control, Executive RBAC & Audit) ---
export interface ErpRebateTier {
  minRevenueVnd: number;
  rebatePct: number;
}

export interface ErpRebateProgram {
  id: string;
  code: string;
  name: string;
  channel: ErpSalesOrder['channel'] | 'all';
  partnerName?: string; // optional specific key account; empty = all customers in channel
  period: string; // YYYY-MM or YYYY-Q#
  promoBudgetVnd: number;
  tiers: ErpRebateTier[];
  accruedAmountVnd: number;
  status: 'active' | 'accrued' | 'settled';
  accrualJournalCode?: string;
  settledJournalCode?: string;
  updatedAt: string;
}

export type ErpGuardrailMetric =
  | 'min_margin_floor'
  | 'max_discount_cap'
  | 'credit_limit_breach'
  | 'overdue_ar_days'
  | 'budget_utilization_pct';

export interface ErpGuardrailRule {
  id: string;
  code: string;
  name: string;
  metric: ErpGuardrailMetric;
  thresholdValue: number;
  action: 'warn' | 'require_approval' | 'block';
  approverRole: string;
  active: boolean;
  updatedAt: string;
}

export interface ErpLotRecallAffected {
  partnerName: string;
  docCode: string;
  qtyDelivered: number;
  unit: string;
  contacted: boolean;
}

export interface ErpLotRecallRecord {
  id: string;
  code: string;
  date: string;
  lotNumber: string;
  sku: string;
  productName: string;
  unit: string;
  severity: 'high' | 'critical';
  reason: string;
  quarantinedQty: number;
  recoveredQty: number;
  affectedCustomers: ErpLotRecallAffected[];
  status: 'investigating' | 'quarantined' | 'recalled' | 'closed';
  actorName: string;
  journalCode?: string;
  updatedAt: string;
}

export interface ErpBudgetControlPlan {
  id: string;
  code: string;
  period: string; // YYYY-MM
  branchName: string;
  department: string;
  costGroup: 'rent_utilities' | 'payroll_ops' | 'logistics_shipping' | 'marketing_platform' | 'procurement' | 'admin_overhead';
  budgetLimitVnd: number;
  warnPct: number; // e.g. 80
  hardCapPct: number; // e.g. 100
  ownerName: string;
  note?: string;
  updatedAt: string;
}

export interface ErpAuditDiffEntry {
  id: string;
  timestamp: string;
  actorName: string;
  module: ErpSubModuleId;
  recordCode: string;
  action: string;
  field: string;
  oldValue: string;
  newValue: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface ErpPurchaseVatInvoice {
  id: string;
  serialNo: string;
  invoiceNumber: string;
  cqtCode?: string;
  invoiceDate: string;
  period: string; // YYYY-MM
  vendorName: string;
  vendorTaxCode: string;
  vendorAddress?: string;
  sourcePoCode?: string;
  sourcePoId?: string;
  description: string;
  subtotalVnd: number;
  vatRatePct: 0 | 5 | 8 | 10;
  vatAmountVnd: number;
  totalVnd: number;
  deductible: boolean;
  status: 'verified' | 'pending_match' | 'rejected' | 'cancelled';
  paymentMethod: 'bank' | 'cash';
  journalCode?: string;
  importSource: 'manual' | 'po_sync' | 'xml_nd123' | 'excel';
  recordedBy: string;
  note?: string;
  createdAt: string;
}

export interface ErpVatSettlementRecord {
  id: string;
  code: string;
  period: string; // YYYY-MM
  outputBaseVnd: number;
  outputVat3331Vnd: number;
  inputBaseVnd: number;
  inputVat1331Vnd: number;
  priorCarryForwardVnd: number;
  deductibleOffsetVnd: number;
  netPayableVatVnd: number;
  nextCarryForwardVnd: number;
  journalCode?: string;
  status: 'draft' | 'settled';
  settledBy: string;
  settledAt: string;
  note?: string;
}

export type ErpRbacResourceKey =
  | 'products'
  | 'branches'
  | 'attendance'
  | 'channels_pricing'
  | 'system_config'
  | 'app_store';

export type ErpResourceCrudAction = 'view' | 'create' | 'edit' | 'delete';

export interface ErpResourceCrudPerm {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface ErpRolePermissionMatrix {
  roleId: string;
  roleName: string;
  description: string;
  departmentId?: string;
  departmentName?: string;
  approvalLimitVnd?: number;
  canViewCostAndMargin: boolean;
  canApproveOrders: boolean;
  canClosePeriod: boolean;
  canExportExcel: boolean;
  canManagePricing: boolean;
  canRecallLots: boolean;
  canOverrideGuardrail: boolean;
  canIssueVatInvoice?: boolean;
  canEditProducts?: boolean;
  canDeleteProducts?: boolean;
  canEditSystemConfig?: boolean;
  canDeleteSystemConfig?: boolean;
  resourcePermissions?: Partial<Record<ErpRbacResourceKey, Partial<ErpResourceCrudPerm>>>;
  allowedModules?: ErpSubModuleId[] | ['ALL'];
  allowedBranchScope: string; // 'ALL' or comma-separated branch codes
  updatedAt: string;
}

// --- Gói R: Free Delivery Route/Distance Optimizer, POD Order Completion, Admin COD Remittance, Debt Reminders & Branch Cash Audits ---
export interface ErpDeliveryTripStop {
  id: string;
  sequence: number;
  orderId?: string;
  orderCode?: string;
  customerName: string;
  customerPhone: string;
  address: string;
  lat: number;
  lng: number;
  legDistanceKm: number;
  cumulativeDistanceKm: number;
  etaMin: number;
  codExpectedVnd: number;
  codCollectedVnd: number;
  status: 'queued' | 'in_transit' | 'delivered' | 'partial' | 'rescheduled' | 'failed';
  recipientName?: string;
  deliveredAt?: string;
  note?: string;
}

export interface ErpDeliveryTrip {
  id: string;
  code: string;
  date: string;
  originHubId: string;
  originName: string;
  originLat: number;
  originLng: number;
  driverName: string;
  driverPhone: string;
  vehicleType: 'motorbike' | 'van_1_5t' | 'truck_3_5t' | 'cold_truck';
  vehiclePlate: string;
  status: 'planned' | 'in_progress' | 'completed' | 'cancelled';
  totalDistanceKm: number;
  savedDistanceKm: number;
  totalDurationMin: number;
  estimatedFuelCostVnd: number;
  totalCodExpectedVnd: number;
  totalCodCollectedVnd: number;
  codRemittedToAdminVnd: number;
  stops: ErpDeliveryTripStop[];
  note?: string;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
}

export interface ErpAdminCodRemittance {
  id: string;
  code: string;
  date: string;
  sourceType: 'shipper_cod' | 'store_cash' | 'branch_safe';
  sourceName: string;
  fromVaultId?: string;
  linkedTripCode?: string;
  toAdminVaultId: string;
  toAdminVaultName: string;
  expectedAmountVnd: number;
  submittedAmountVnd: number;
  varianceVnd: number;
  method: 'cash' | 'bank';
  bankRefCode?: string;
  status: 'pending_confirm' | 'confirmed' | 'rejected';
  submittedBy: string;
  submittedAt: string;
  confirmedBy?: string;
  confirmedAt?: string;
  journalCode?: string;
  note?: string;
  rejectReason?: string;
}

export interface ErpDebtReminderLog {
  id: string;
  debtId?: string;
  debtCode: string;
  partnerName: string;
  channel: 'zalo' | 'sms' | 'email' | 'phone';
  escalationLevel: 'gentle_1' | 'firm_2' | 'urgent_hold';
  remainingAmountVnd: number;
  promisedPayDate?: string;
  promisedAmountVnd?: number;
  messagePreview: string;
  status: 'sent' | 'promised' | 'settled';
  sentBy: string;
  sentAt: string;
}

export interface ErpBranchCashAuditRecord {
  id: string;
  date: string;
  vaultId: string;
  vaultName: string;
  branchType: ErpCashVault['branchType'];
  systemBalanceVnd: number;
  countedBalanceVnd: number;
  varianceVnd: number;
  auditedBy: string;
  note?: string;
  createdAt: string;
}

// --- Gói S: Odoo-Grade Comprehensive Employee HR Profile (Synced with Member & Company Org) ---
export interface ErpEmployeeProfile {
  id: string;
  employeeCode: string;
  linkedMemberId?: string;
  linkedUsername?: string;
  rbacRoleId?: string;
  fullName: string;
  workEmail: string;
  personalEmail?: string;
  workPhone: string;
  // Work Info
  departmentId: string;
  departmentName: string;
  jobTitle: string;
  managerName: string;
  workLocation: string;
  contractType: 'indefinite' | 'fixed_12m' | 'fixed_36m' | 'probation' | 'collaborator';
  hireDate: string;
  employmentStatus: 'active' | 'probation' | 'on_leave' | 'resigned';
  // Private Info & Legal ID (Odoo Private Information tab)
  gender: 'male' | 'female' | 'other';
  dateOfBirth: string;
  nationality: string;
  nationalId: string; // CCCD 12 số
  nationalIdIssueDate: string;
  nationalIdIssuePlace: string;
  passportNo?: string;
  personalTaxCode: string; // MST cá nhân
  socialInsuranceNo: string; // Mã sổ BHXH
  healthInsuranceNo: string; // Số thẻ BHYT
  maritalStatus: 'single' | 'married' | 'divorced' | 'widowed';
  spouseName?: string;
  dependentsCount: number; // Người phụ thuộc giảm trừ gia cảnh
  hometown: string; // Quê quán / Nguyên quán
  permanentAddress: string; // Địa chỉ thường trú
  currentAddress: string; // Địa chỉ tạm trú / Chỗ ở hiện tại
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  // Education, Certifications & Driver's License
  educationLevel: 'high_school' | 'vocational' | 'college' | 'bachelor' | 'master' | 'phd';
  major: string;
  university: string;
  graduationYear: string;
  certifications: string[];
  driverLicenseClass: 'none' | 'A1' | 'A2' | 'B1' | 'B2' | 'C' | 'D' | 'E' | 'FC';
  driverLicenseNo?: string;
  driverLicenseIssueDate?: string;
  driverLicenseExpiryDate?: string;
  // Bank, Payroll & Benefits
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  bankBranch: string;
  baseSalaryVnd: number;
  positionAllowanceVnd: number;
  mealAllowanceVnd: number;
  transportPhoneAllowanceVnd: number;
  insuranceSalaryVnd: number;
  annualLeaveDays: number;
  benefits: string[]; // BH sức khỏe PVI, Thưởng T13, Khám sức khỏe, ESOP, Du lịch...
  assignedAssets?: string; // Laptop, Xe công ty, Điện thoại...
  syncSource: 'member_account' | 'company_org' | 'hr_manual';
  lastSyncedAt?: string;
  updatedAt: string;
}

// --- Gói U: Dedicated Marketing Suite (Campaigns, Trade/POSM, Content/Brand, CRM/Affiliate) ---
export interface ErpMarketingCampaign {
  id: string;
  code: string;
  name: string;
  channel: 'facebook_ads' | 'tiktok_ads' | 'google_ads' | 'shopee_ads' | 'zalo_oa' | 'offline_event' | 'multi_channel';
  objective: 'awareness' | 'leads' | 'conversions' | 'retention';
  budgetVnd: number;
  spentVnd: number;
  revenueAttributedVnd: number;
  leadsCount: number;
  ordersCount: number;
  ownerName: string;
  ownerCode?: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  utmCode?: string;
  notes?: string;
  createdAt: string;
}

export interface ErpMarketingTradeProgram {
  id: string;
  code: string;
  name: string;
  programType: 'voucher' | 'discount_tier' | 'posm_display' | 'sampling' | 'rebate_npp' | 'combo_bundle';
  targetChannel: 'gt' | 'mt' | 'horeca' | 'ecom' | 'retail_pos' | 'all';
  voucherCode?: string;
  discountPct?: number;
  budgetVnd: number;
  usedVnd: number;
  targetOutlets: number;
  achievedOutlets: number;
  linkedSku?: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'active' | 'ended';
  notes?: string;
  createdAt: string;
}

export interface ErpMarketingContentItem {
  id: string;
  code: string;
  title: string;
  contentType: 'short_video' | 'livestream' | 'seo_blog' | 'social_post' | 'brand_asset' | 'pr_release';
  platform: 'tiktok' | 'facebook' | 'youtube' | 'website' | 'instagram' | 'zalo';
  assigneeName: string;
  publishDate: string;
  viewsCount: number;
  engagementCount: number;
  status: 'brief' | 'producing' | 'review' | 'scheduled' | 'published';
  briefUrl?: string;
  notes?: string;
  createdAt: string;
}

export interface ErpMarketingLead {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email?: string;
  companyName?: string;
  leadType: 'b2b_distributor' | 'horeca_cafe' | 'affiliate_ctv' | 'dropship_partner' | 'retail_vip';
  sourceChannel: string;
  stage: 'new' | 'contacted' | 'sampling' | 'proposal' | 'won' | 'lost';
  expectedValueVnd: number;
  ownerName: string;
  notes?: string;
  createdAt: string;
}

// --- Gói V: QR Code & GPS Geofencing Workplace Attendance ---
export interface ErpAttendanceLocation {
  id: string;
  code: string;
  name: string;
  address: string;
  warehouseId?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  shiftStartTime: string; // e.g. "08:30"
  shiftEndTime: string; // e.g. "17:30"
  allowQr: boolean;
  allowGps: boolean;
  qrSecret: string;
  active: boolean;
  createdAt: string;
}

export interface ErpAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  jobTitle?: string;
  locationId: string;
  locationName: string;
  method: 'qr' | 'gps';
  checkInAt: string;
  checkOutAt?: string;
  checkInLat?: number;
  checkInLng?: number;
  checkOutLat?: number;
  checkOutLng?: number;
  distanceMeters?: number;
  gpsAccuracyMeters?: number;
  withinGeofence: boolean;
  lateMinutes: number;
  workedHours: number;
  status: 'on_time' | 'late' | 'outside_radius' | 'checked_out';
  note?: string;
  createdAt: string;
}

// --- Gói W: Company Branches & Business Locations (Chi nhánh, VPĐD, Cửa hàng, Xưởng, ĐĐKD) ---
export type ErpBusinessBranchType =
  | 'headquarters'
  | 'regional_branch'
  | 'sales_office'
  | 'retail_store'
  | 'showroom_flagship'
  | 'roastery_factory'
  | 'distribution_station'
  | 'franchise_outlet';

export interface ErpBusinessBranch {
  id: string;
  code: string;
  name: string;
  branchType: ErpBusinessBranchType;
  parentBranchId?: string;
  parentBranchName?: string;
  region: string;
  province: string;
  address: string;
  taxSubCode?: string; // Mã số thuế chi nhánh / Mã số ĐĐKD 5 số
  businessLicenseNo?: string; // Giấy CNĐKĐĐKD
  phone: string;
  email?: string;
  managerName: string;
  managerEmployeeCode?: string;
  linkedWarehouseId?: string;
  linkedWarehouseName?: string;
  linkedCashVaultId?: string;
  linkedCashVaultName?: string;
  linkedBankVaultId?: string;
  linkedBankVaultName?: string;
  latitude?: number;
  longitude?: number;
  geofenceRadiusMeters?: number;
  operatingHours?: string;
  status: 'active' | 'setup' | 'paused' | 'closed';
  syncAttendanceLocation?: boolean;
  linkedAttendanceLocationId?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}
