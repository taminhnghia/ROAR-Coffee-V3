import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'manager' | 'staff';
export type Language = 'vi' | 'en';
export type ThemeMode = 'light' | 'dark';
export type LeadSegment = 'vip' | 'hot' | 'new' | 'followup' | 'upsell' | 'partner';
export type OutreachStatus = 'new' | 'friend_sent' | 'connected' | 'pitched' | 'replied' | 'closed';
export type SocialChannel = 'zalo' | 'facebook' | 'instagram' | 'whatsapp';
export type CampaignChannel = 'zalo' | 'facebook' | 'instagram' | 'omnichannel';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
export type PaymentMethod = 'vietqr' | 'momo' | 'zalopay' | 'vnpay' | 'napas' | 'visa_mc' | 'paypal';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled';
export type TaskCategory = 'followup' | 'meeting' | 'call' | 'upsell' | 'order';
export type TaskPriority = 'low' | 'medium' | 'high';
export type NotificationType = 'order' | 'lead' | 'reminder' | 'system';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  language: Language;
  theme: ThemeMode;
  twoFactorEnabled: boolean;
  voiceReminderEnabled: boolean;
  weeklyReportDay: 'monday' | 'friday' | 'sunday';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateSecurity {
  uid: string;
  email: string;
  twoFactorSecret: string;
  weeklyReportEmail: string;
  updatedAt?: Timestamp;
}

export interface Lead {
  id: string;
  ownerId: string;
  fullName: string;
  phone: string;
  normalizedPhone: string;
  carrier: string;
  segment: LeadSegment;
  tags: string[];
  channels: string[];
  outreachStatus: OutreachStatus;
  estimatedValue: number;
  notes: string;
  assignedTo?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Campaign {
  id: string;
  ownerId: string;
  name: string;
  channel: CampaignChannel;
  targetSegment: 'all' | LeadSegment;
  status: CampaignStatus;
  scriptTemplate: string;
  followUpSteps: string[];
  sentCount: number;
  repliedCount: number;
  convertedCount: number;
  revenue: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Order {
  id: string;
  ownerId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  amount: number;
  currency: 'VND' | 'USD';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  bankCode: string;
  assignedTo?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaskReminder {
  id: string;
  ownerId: string;
  title: string;
  category: TaskCategory;
  tags: string[];
  priority: TaskPriority;
  dueAt: string;
  voiceEnabled: boolean;
  completed: boolean;
  customerName: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt?: Timestamp;
}

export interface AIScriptResult {
  friendRequestNote: string;
  greetingMessage: string;
  followUpSteps: string[];
  upsellMessage: string;
  closingCta: string;
}

export interface AIReplyResult {
  quickReply: string;
  upsellAngle: string;
  suggestedNextAction: string;
}

export interface AIWeeklySummaryResult {
  headline: string;
  summary: string;
  recommendations: string[];
}

export interface AILeadPriorityPick {
  leadId: string;
  priorityReason: string;
  recommendedChannel: string;
  suggestedOpeningLine: string;
  upsellSuggestion: string;
}

export interface MediaAsset {
  id: string;
  title: string;
  category: 'product' | 'pricing' | 'feedback' | 'promo';
  caption: string;
  url: string;
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DripAutomationConfig {
  onFriendSent: boolean;
  onPitched: boolean;
  onClosedUpsell: boolean;
  autoVoiceAlert: boolean;
}

export interface ParsedAILead {
  fullName: string;
  phone: string;
  segment: LeadSegment;
  estimatedValue: number;
  notes: string;
  followUpTaskTitle?: string;
  followUpHours?: number;
}

export interface SlaWatchdogConfig {
  leadSlaHours: number;
  unpaidOrderHours: number;
  autoVoiceWarning: boolean;
  autoReassignOnOverdue: boolean;
}

export interface PublicCatalogItem {
  id: string;
  name: string;
  priceVnd: number;
  description: string;
}

export interface PublicStoreConfig {
  storeName: string;
  tagline: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  items: PublicCatalogItem[];
}

export interface AIChatCopilotResult {
  dealScore: number;
  temperature: 'hot' | 'warm' | 'cold';
  mainObjection: string;
  psychologicalInsight: string;
  replyOptions: {
    soft: string;
    urgent: string;
    upsell: string;
  };
  recommendedTag: string;
}

export interface ObjectionPlaybookItem {
  id: string;
  objection: string;
  category: string;
  response: string;
  upsellTip: string;
  createdAt: string;
}

export interface LoyaltyConfig {
  repurchaseCycleDays: number;
  voucherPrefix: string;
  discountPercent: number;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface MonthlyTargetConfig {
  month: string; // YYYY-MM
  teamTargetVnd: number;
  defaultCogsPercent: number;
  repTargets: Record<string, number>;
}

export interface QuoteLineItem {
  id: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
}

export interface ParsedVoiceCommand {
  intent: 'create_task' | 'search_lead' | 'navigate' | 'morning_briefing' | 'unknown';
  summary: string;
  targetTab?: 'dashboard' | 'leads' | 'inbox' | 'campaigns' | 'orders' | 'inventory' | 'tasks' | 'automation' | 'reports' | 'settings';
  searchQuery?: string;
  taskTitle?: string;
  taskCustomerName?: string;
  taskHoursFromNow?: number;
  taskPriority?: TaskPriority;
}

export interface ScannedPaymentSlip {
  amountVnd: number;
  bankName: string;
  senderName: string;
  transferMemo: string;
  detectedOrderCode: string;
  matchedOrderId: string;
  confidence: 'high' | 'medium' | 'low';
  thankYouMessage: string;
  warning?: string;
}

export type LoyaltyTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface CustomerPortalOrderSummary {
  orderCode: string;
  itemsSummary: string;
  amount: number;
  currency: 'VND' | 'USD';
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  createdAtIso: string;
}

export interface CustomerPortalProfile {
  normalizedPhone: string;
  displayPhone: string;
  fullName: string;
  tier: LoyaltyTier;
  points: number;
  totalSpentVnd: number;
  nextTierTargetVnd: number;
  orders: CustomerPortalOrderSummary[];
  updatedAt: string;
}

export interface DeliveryAddressRecord {
  key: string; // orderId or normalizedPhone
  address: string;
  district: string;
  note: string;
  updatedAt: string;
}

export type AuditActionType =
  | 'order_created'
  | 'order_paid'
  | 'order_status'
  | 'slip_verified'
  | 'stock_updated'
  | 'rfm_winback'
  | 'route_dispatched'
  | 'portal_shared';

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: AuditActionType;
  entityLabel: string;
  detail: string;
  createdAt: string;
}

export type RoleplayPersonaId =
  | 'price_skeptic'
  | 'b2b_wholesale'
  | 'delay_staller'
  | 'past_complaint';

export interface RoleplayMessage {
  role: 'customer' | 'sales';
  text: string;
  score?: number;
  feedback?: string;
  betterReply?: string;
}

export interface RoleplayTurnResult {
  customerReply: string;
  turnScore: number;
  coachingFeedback: string;
  betterReplyExample: string;
  dealProgressPct: number;
  dealClosed: boolean;
}

export type ExpenseCategory = 'ads' | 'shipping' | 'packaging' | 'rent' | 'salary' | 'other';

export interface ExpenseItem {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amountVnd: number;
  createdAt: string;
}

export type ShippingCarrier = 'GHN' | 'GHTK' | 'ViettelPost' | 'J&T' | 'GrabExpress' | 'Ahamove';

export interface ShipmentRecord {
  orderId: string;
  orderCode: string;
  carrier: ShippingCarrier;
  trackingCode: string;
  codAmount: number;
  note: string;
  updatedAt: string;
}

export interface AffiliatePartner {
  id: string;
  name: string;
  phone: string;
  code: string;
  commissionPct: number;
  ordersCount: number;
  referredRevenueVnd: number;
  createdAt: string;
}

export interface CannedSnippet {
  id: string;
  title: string;
  category: 'greeting' | 'order' | 'shipping' | 'review' | 'followup';
  bodyVi: string;
  bodyEn: string;
  isCustom?: boolean;
}

export interface CallSummaryResult {
  summaryBullets: string[];
  sentiment: 'positive' | 'neutral' | 'hesitant';
  suggestedStatus: OutreachStatus;
  nextTaskTitle: string;
  nextTaskHours: number;
}

export interface CallLogEntry {
  id: string;
  normalizedPhone: string;
  customerName: string;
  rawTranscript: string;
  summaryBullets: string[];
  sentiment: 'positive' | 'neutral' | 'hesitant';
  nextTaskTitle: string;
  createdAt: string;
}

export type TicketCategory = 'warranty' | 'return' | 'delivery_issue' | 'complaint';
export type TicketPriority = 'urgent' | 'normal' | 'low';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  ticketCode: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  description: string;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalLineItem {
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
}

export interface ProposalQuote {
  id: string;
  quoteCode: string;
  customerName: string;
  customerPhone: string;
  items: ProposalLineItem[];
  discountPct: number;
  subtotalVnd: number;
  totalVnd: number;
  terms: string;
  validUntil: string;
  status: 'pending' | 'signed' | 'converted';
  signerName?: string;
  signatureDataUrl?: string;
  signedAt?: string;
  createdAt: string;
}

export type MilestoneType = 'birthday' | 'anniversary' | 'store_opening';

export interface CustomerMilestone {
  id: string;
  customerName: string;
  phone: string;
  milestoneType: MilestoneType;
  monthDay: string; // MM-DD
  year?: number;
  giftNote: string;
  createdAt: string;
}

export type BillingCycle = 'weekly' | 'biweekly' | 'monthly' | 'quarterly';
export type ContractStatus = 'active' | 'paused' | 'ended';

export interface RecurringContract {
  id: string;
  contractCode: string;
  customerName: string;
  customerPhone: string;
  planName: string;
  itemsSummary: string;
  amountVnd: number;
  cycle: BillingCycle;
  nextBillingDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: ContractStatus;
  ordersGeneratedCount: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingConfig {
  title: string;
  subtitle: string;
  location: string;
  slotDurationMinutes: number;
  workStartHour: number;
  workEndHour: number;
  services: string[];
}

export type BookingStatus = 'confirmed' | 'completed' | 'cancelled';

export interface BookingRecord {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  service: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

export type CustomerTierKey = 'retail' | 'vip' | 'agent_2' | 'agent_1';

export interface PriceListConfig {
  tierDiscounts: Record<CustomerTierKey, number>;
  volumeBreaks: Array<{ minQty: number; extraDiscountPct: number }>;
  skuOverrides: Record<string, Partial<Record<CustomerTierKey, number>>>;
  updatedAt: string;
}

export interface CsatSurveyRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  rating: number; // 1..5
  comment: string;
  tags: string[];
  autoTicketCode?: string;
  createdAt: string;
}

export interface SupplierItem {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  category: string;
  paymentTerms: string;
  notes: string;
  createdAt: string;
}

export interface PurchaseOrderLine {
  productId?: string;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
}

export type PurchaseOrderStatus = 'ordered' | 'received' | 'cancelled';

export interface PurchaseOrder {
  id: string;
  poCode: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseOrderLine[];
  totalCostVnd: number;
  status: PurchaseOrderStatus;
  paymentStatus: 'unpaid' | 'paid';
  expectedDate: string;
  receivedAt?: string;
  notes: string;
  createdAt: string;
}

export interface StaffPermissionConfig {
  canViewCostPrice: boolean;
  canEditDiscounts: boolean;
  canExportExcel: boolean;
  canDeleteRecords: boolean;
  canManageInventory: boolean;
  maskCustomerPhones?: boolean;
  maxDiscountPct: number;
  updatedAt: string;
}

export interface AdminPolicyConfig {
  managerCanManageAccounts: boolean;
  managerCanManagePermissions: boolean;
  managerCanBackupRestore: boolean;
  managerCanResetDemo: boolean;
  managerCanViewReports: boolean;
  managerCanApproveFinance: boolean;
  adminEmails: string[];
  updatedAt: string;
}

export interface ShiftAttendanceRecord {
  id: string;
  staffName: string;
  staffEmail: string;
  role: UserRole;
  clockInAt: string;
  clockOutAt?: string;
  durationMinutes?: number;
  note: string;
}

// 1. Unified Omnichannel Inbox & SLA
export type InboxChannel = 'zalo' | 'facebook' | 'webchat' | 'sms';
export type InboxStatus = 'open' | 'resolved';

export interface InboxMessage {
  id: string;
  sender: 'customer' | 'agent';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface InboxThread {
  id: string;
  customerName: string;
  customerPhone: string;
  channel: InboxChannel;
  status: InboxStatus;
  tags: string[];
  assignedTo: string;
  unreadCount: number;
  firstCustomerAt: string;
  firstAgentReplyAt?: string;
  firstResponseSeconds?: number;
  lastMessageAt: string;
  messages: InboxMessage[];
}

// 2. Lead Scoring Engine & Round-Robin Auto-Routing
export interface LeadScoringConfig {
  pointsHasPhone: number;
  pointsVipOrHot: number;
  pointsHighValue: number;
  highValueThresholdVnd: number;
  pointsMultiChannel: number;
  pointsBookedAppointment: number;
  penaltyInactiveDays: number;
  inactiveDaysThreshold: number;
  gradeAMin: number;
  gradeBMin: number;
  roundRobinEnabled: boolean;
  onlyClockedInReps: boolean;
  maxActiveLeadsPerRep: number;
  slaReclaimMinutes: number;
  lastRoundRobinIndex: number;
  updatedAt: string;
}

// 3. Multi-Level Approval Workflows
export type ApprovalType = 'discount_override' | 'credit_limit' | 'refund' | 'large_po';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ApprovalRequest {
  id: string;
  requestCode: string;
  type: ApprovalType;
  title: string;
  referenceCode: string;
  customerOrSupplier: string;
  amountVnd: number;
  requestedDiscountPct?: number;
  requestedBy: string;
  reason: string;
  status: ApprovalStatus;
  reviewedBy?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
}

// 4. Weighted Sales Forecast & Tiered Commission Engine
export interface CommissionBracket {
  id: string;
  label: string;
  minAttainmentPct: number;
  ratePct: number;
}

export interface CommissionForecastConfig {
  stageProbabilities: Record<OutreachStatus, number>;
  brackets: CommissionBracket[];
  recurringBonusPct: number;
  quarterlyMultiplier: number;
  updatedAt: string;
}

// 5. Barcode/QR Stocktake & Batch/Expiry (FEFO)
export interface InventoryBatch {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  batchCode: string;
  mfgDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  qty: number;
  binLocation: string;
  createdAt: string;
}

export interface StocktakeLine {
  productId: string;
  sku: string;
  name: string;
  systemQty: number;
  countedQty: number;
  variance: number;
  costPrice: number;
  varianceValueVnd: number;
}

export interface StocktakeSession {
  id: string;
  code: string;
  conductedBy: string;
  reconciled: boolean;
  totalVarianceUnits: number;
  totalVarianceValueVnd: number;
  lines: StocktakeLine[];
  note: string;
  createdAt: string;
}

// 6. Sales Playbook & Trackable Document/Catalogue Hub
export type SalesDocCategory = 'catalogue' | 'battlecard' | 'playbook' | 'contract_template';

export interface SalesDocViewEvent {
  id: string;
  viewerName: string;
  source: string;
  openedAt: string;
  dwellSeconds: number;
}

export interface SalesDocItem {
  id: string;
  docCode: string;
  title: string;
  category: SalesDocCategory;
  summary: string;
  content: string;
  highlights: string[];
  externalUrl?: string;
  totalViews: number;
  totalDwellSeconds: number;
  lastViewedAt?: string;
  viewLogs: SalesDocViewEvent[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// BASE.VN × GETFLY.VN ENTERPRISE MODULES
// ============================================================================

// 1. Base Wework: Projects, Kanban & Gantt Tasks
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';
export type ProjectTaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export interface ProjectSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface ProjectTaskItem {
  id: string;
  title: string;
  status: ProjectTaskStatus;
  priority: TaskPriority;
  assignee: string;
  watchers: string[];
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  progressPct: number;
  subtasks: ProjectSubtask[];
  notes: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  code: string;
  name: string;
  customerName: string;
  orderCode?: string;
  manager: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  budgetVnd: number;
  description: string;
  tasks: ProjectTaskItem[];
  createdAt: string;
  updatedAt: string;
}

// 2. Base Workflow: Multi-Step Cross-Department SOP Pipelines
export interface SopStageChecklistItem {
  id: string;
  label: string;
  required: boolean;
  done: boolean;
}

export interface SopStageDefinition {
  id: string;
  name: string;
  ownerRole: string;
  slaHours: number;
  checklist: SopStageChecklistItem[];
}

export interface SopRunHistoryEntry {
  stageName: string;
  movedBy: string;
  movedAt: string;
  note: string;
}

export interface SopWorkflowInstance {
  id: string;
  code: string;
  templateType: 'onboarding' | 'service_delivery' | 'warranty_return' | 'hiring_handover';
  title: string;
  customerOrTarget: string;
  currentStageIndex: number;
  assignee: string;
  status: 'in_progress' | 'completed' | 'blocked';
  stageEnteredAt: string;
  stages: SopStageDefinition[];
  history: SopRunHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

// 3. Base Request: Internal E-Forms & Multi-Level Approvals
export type InternalRequestCategory = 'leave' | 'advance_payment' | 'procurement' | 'overtime';
export type InternalRequestStatus = 'pending_l1' | 'pending_l2' | 'approved' | 'rejected';

export interface InternalRequestApprovalStep {
  level: 1 | 2;
  roleLabel: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewer?: string;
  note?: string;
  reviewedAt?: string;
}

export interface InternalRequestRecord {
  id: string;
  code: string;
  category: InternalRequestCategory;
  title: string;
  requesterName: string;
  department: string;
  amountVnd: number;
  dateFrom?: string;
  dateTo?: string;
  reason: string;
  status: InternalRequestStatus;
  steps: InternalRequestApprovalStep[];
  postedExpenseId?: string;
  createdAt: string;
  updatedAt: string;
}

// 4. Base Goal & Getfly KPI: OKR & KPI Tree
export type OkrLevel = 'company' | 'department' | 'individual';
export type OkrSyncMetric = 'manual' | 'paid_revenue_vnd' | 'closed_orders' | 'hot_leads';

export interface OkrCheckInLog {
  id: string;
  author: string;
  value: number;
  confidence: 'on_track' | 'at_risk' | 'behind';
  note: string;
  createdAt: string;
}

export interface OkrKeyResult {
  id: string;
  title: string;
  unit: string;
  startValue: number;
  targetValue: number;
  currentValue: number;
  syncMetric: OkrSyncMetric;
  owner: string;
  checkIns: OkrCheckInLog[];
}

export interface OkrObjective {
  id: string;
  code: string;
  title: string;
  period: string; // e.g. Q4-2026
  level: OkrLevel;
  parentId?: string;
  owner: string;
  department: string;
  keyResults: OkrKeyResult[];
  createdAt: string;
  updatedAt: string;
}

// 5. Getfly Marketing Automation: Opt-in Form Builder & Multi-Day Drip Journeys
export interface OptInFormRecord {
  id: string;
  formCode: string;
  name: string;
  headline: string;
  subtitle: string;
  offerBadge: string;
  ctaLabel: string;
  utmSource: string;
  autoSegment: LeadSegment;
  autoTag: string;
  interestOptions: string[];
  linkedJourneyId?: string;
  active: boolean;
  viewsCount: number;
  submissionsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DripJourneyStep {
  id: string;
  dayOffset: number;
  channel: 'zalo' | 'sms' | 'email';
  title: string;
  messageTemplate: string;
}

export interface DripJourneyEnrollment {
  id: string;
  leadName: string;
  leadPhone: string;
  enrolledAt: string;
  completedStepIds: string[];
  status: 'active' | 'completed';
}

export interface DripJourneyRecord {
  id: string;
  name: string;
  trigger: 'optin_form' | 'first_purchase' | 'inactive_30d';
  active: boolean;
  steps: DripJourneyStep[];
  enrollments: DripJourneyEnrollment[];
  createdAt: string;
  updatedAt: string;
}

// 6. Base Inside & Base Asset: Company Newsfeed & Asset Allocation
export type InsidePostCategory = 'announcement' | 'policy' | 'recognition' | 'poll';

export interface InsidePollOption {
  id: string;
  label: string;
  voters: string[];
}

export interface InsidePostRecord {
  id: string;
  title: string;
  category: InsidePostCategory;
  content: string;
  authorName: string;
  pinned: boolean;
  acknowledgedBy: string[];
  pollOptions?: InsidePollOption[];
  createdAt: string;
}

export type AssetCategory = 'laptop' | 'pos_scanner' | 'demo_sample' | 'office_gear';
export type AssetStatus = 'available' | 'assigned_staff' | 'loaned_client' | 'maintenance';

export interface AssetHistoryLog {
  id: string;
  action: string;
  holder: string;
  actor: string;
  note: string;
  at: string;
}

export interface CompanyAssetRecord {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  serialNumber: string;
  valueVnd: number;
  status: AssetStatus;
  assignedTo: string;
  assignedPhone?: string;
  dueReturnDate?: string;
  nextMaintenanceDate?: string;
  notes: string;
  history: AssetHistoryLog[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// ENTERPRISE CRM / DMS / ERP PRO MODULES
// ============================================================================

// 1. VAT E-Invoices & Bank Reconciliation
export type VatInvoiceStatus = 'unissued' | 'issued' | 'sent';

export interface VatInvoiceRecord {
  id: string;
  invoiceNumber: string;
  serialCode: string; // e.g. 1C26TKV
  orderId?: string;
  orderCode: string;
  companyName: string;
  taxCode: string; // MST
  billingAddress: string;
  invoiceEmail: string;
  subtotalVnd: number;
  vatRatePct: number; // 0, 5, 8, 10
  vatAmountVnd: number;
  totalVnd: number;
  status: VatInvoiceStatus;
  issuedAt?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// 2. Multi-Warehouse & Inter-Branch Stock Transfers
export interface WarehouseBranch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  managerName: string;
  isDefault?: boolean;
  /** Map of SKU -> stock count in this branch */
  skuStock: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export type StockTransferStatus = 'in_transit' | 'received' | 'cancelled';

export interface StockTransferLine {
  sku: string;
  productName: string;
  qty: number;
}

export interface StockTransferRecord {
  id: string;
  transferCode: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  items: StockTransferLine[];
  status: StockTransferStatus;
  createdBy: string;
  receivedBy?: string;
  receivedAt?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// 3. Field Sales GPS Check-in & Route Visit Log (DMS)
export type FieldVisitOutcome = 'met_owner' | 'owner_absent' | 'order_closed' | 'follow_up';

export interface FieldVisitRecord {
  id: string;
  salesRep: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  outcome: FieldVisitOutcome;
  orderValueVnd?: number;
  notes: string;
  photoDataUrl?: string;
  shelfAudit?: ShelfAuditResult;
  checkedInAt: string;
}

// 4. B2B Mutual Deal Room (/?deal=ID)
export type DealRoomStage = 'discovery' | 'proposal' | 'negotiation' | 'contract_review' | 'won';

export interface DealRoomMilestone {
  id: string;
  title: string;
  owner: 'seller' | 'buyer' | 'both';
  dueDate: string;
  done: boolean;
  completedAt?: string;
}

export interface DealRoomDoc {
  id: string;
  title: string;
  category: 'quote' | 'profile' | 'contract' | 'spec';
  url?: string;
  summary: string;
}

export interface DealRoomComment {
  id: string;
  authorName: string;
  authorRole: 'seller' | 'buyer';
  message: string;
  createdAt: string;
}

export interface DealRoomRecord {
  id: string;
  dealCode: string;
  title: string;
  clientCompany: string;
  clientContact: string;
  clientPhone: string;
  sellerOwner: string;
  dealValueVnd: number;
  stage: DealRoomStage;
  targetCloseDate: string;
  welcomeMessage: string;
  milestones: DealRoomMilestone[];
  docs: DealRoomDoc[];
  comments: DealRoomComment[];
  viewsCount: number;
  lastClientActivityAt?: string;
  createdAt: string;
  updatedAt: string;
}

// 5. Unified Monthly Payroll Engine & Payslips
export interface StaffSalaryRule {
  staffName: string;
  roleTitle: string;
  department: string;
  bankName: string;
  bankAccount: string;
  baseSalaryVnd: number;
  allowanceVnd: number;
  hourlyOtRateVnd: number;
  standardWorkDays: number;
}

export interface PayrollLineItem {
  staffName: string;
  roleTitle: string;
  department: string;
  bankName: string;
  bankAccount: string;
  workedShifts: number;
  workedHours: number;
  baseSalaryVnd: number;
  allowanceVnd: number;
  overtimePayVnd: number;
  commissionVnd: number;
  salesRevenueVnd: number;
  advanceDeductionVnd: number;
  netPayVnd: number;
}

export interface PayrollRunRecord {
  id: string;
  monthKey: string; // YYYY-MM
  status: 'draft' | 'finalized' | 'paid';
  totalNetVnd: number;
  totalBaseVnd: number;
  totalCommissionVnd: number;
  totalAdvanceVnd: number;
  lines: PayrollLineItem[];
  note: string;
  finalizedBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 6. MobiWork DMS: Sales Squads, Hierarchy (RSM/ASM/GSBH/Sales) & Team Data Isolation
export type SalesChannelType = 'GT' | 'MT' | 'HORECA' | 'B2B' | 'ONLINE';
export type SalesRoleLevel = 'RSM' | 'ASM' | 'GSBH' | 'SALES';
export type SquadIsolationMode = 'team_only' | 'rep_only' | 'shared';
export type VisitFrequencyCode = 'F1' | 'F2' | 'F4' | 'F8';

export interface SalesSquadMember {
  id: string;
  name: string;
  phone: string;
  roleLevel: SalesRoleLevel;
  routeDays: string[];
  visitFrequency: VisitFrequencyCode;
  monthlyTargetVnd: number;
  active: boolean;
}

export interface SalesSquadRecord {
  id: string;
  code: string;
  name: string;
  region: string;
  channel: SalesChannelType;
  asmName: string;
  supervisorName: string;
  monthlyTargetVnd: number;
  dataIsolation: SquadIsolationMode;
  territories: string[];
  members: SalesSquadMember[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 7 BREAKTHROUGH "WOW" CRM MODULES
// ============================================================================

// 1. AI Voice-to-CRM Hands-Free Deal Parser
export interface VoiceDealParseResult {
  customerName: string;
  customerPhone: string;
  matchedSku?: string;
  productName: string;
  quantity: number;
  totalAmountVnd: number;
  depositVnd: number;
  paymentStatus: 'paid' | 'unpaid';
  deliveryNote: string;
  followUpTaskTitle: string;
  followUpDueAt: string;
  zaloConfirmationMessage: string;
  summary: string;
}

// 2. Roleplay Training Session Scoreboard
export interface RoleplaySessionRecord {
  id: string;
  salesRep: string;
  persona: RoleplayPersonaId;
  avgScore: number;
  dealProgressPct: number;
  dealClosed: boolean;
  turnsCount: number;
  createdAt: string;
}

// 3. Digital Business Card NFC / QR (e-Card Mini-Site)
export interface SalesECardRecord {
  id: string;
  code: string;
  salesRep: string;
  roleTitle: string;
  squadCode: string;
  phone: string;
  zaloPhone: string;
  email: string;
  companyName: string;
  headline: string;
  bio: string;
  featuredSkus: string[];
  viewsCount: number;
  leadsCaptured: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// 4. Predictive Churn Win-Back Action Log
export interface WinBackActionRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  riskScore: number;
  voucherCode: string;
  discountPct: number;
  actorName: string;
  channel: 'zalo' | 'call' | 'sms';
  createdAt: string;
}

// 5. Camera AI Vision Field Scanner (Business Card / Paper Invoice / Retail Shelf)
export type VisionScanMode = 'business_card' | 'paper_invoice' | 'retail_shelf';

export interface VisionScanRecord {
  id: string;
  mode: VisionScanMode;
  salesRep: string;
  summary: string;
  extractedName?: string;
  extractedPhone?: string;
  extractedCompany?: string;
  extractedEmail?: string;
  extractedAddress?: string;
  extractedTotalVnd?: number;
  itemsDetected: Array<{ name: string; qty?: number; priceVnd?: number; brand?: string }>;
  shelfComplianceScore?: number;
  competitorNotes?: string;
  recommendations: string[];
  createdAt: string;
}

// 6. B2B Wholesale Partner Portal (/?b2b=CODE)
export type B2BPartnerTier = 'platinum' | 'gold' | 'silver';

export interface B2BPartnerRecord {
  id: string;
  code: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  taxCode: string;
  address: string;
  tier: B2BPartnerTier;
  discountPct: number;
  creditLimitVnd: number;
  usedCreditVnd: number;
  accountManager: string;
  squadCode: string;
  totalOrders: number;
  totalSpendVnd: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// 7. Member Account Authentication & Management System
export interface MemberAccountRecord {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  squadCode: string;
  active: boolean;
  language: Language;
  theme: ThemeMode;
  voiceReminderEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  passwordChangedAt?: string;
  mustChangePassword?: boolean;
}

export interface MemberSessionUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  squadCode: string;
  language: Language;
  theme: ThemeMode;
  voiceReminderEnabled: boolean;
  passwordChangedAt?: string;
  mustChangePassword?: boolean;
}

// 8. Enterprise Integrations: Zalo OA/ZNS & Meta Graph API
export interface IntegrationEnvStatus {
  zaloOa: boolean;
  metaGraph: boolean;
  voip: boolean;
  ghn: boolean;
  ghtk: boolean;
  viettelPost: boolean;
  einvoice: boolean;
}

export interface ZaloZnsTemplate {
  id: string;
  name: string;
  category: 'order_confirm' | 'shipping_update' | 'vip_reorder' | 'thank_you';
  previewText: string;
  priceVnd: number;
  params: string[];
}

export interface ZaloMetaMessageLog {
  id: string;
  channel: 'zalo_zns' | 'zalo_oa' | 'facebook_messenger' | 'facebook_comment';
  direction: 'outbound' | 'inbound';
  recipientName: string;
  recipientContact: string;
  templateName?: string;
  messageBody: string;
  deliveryMode: 'live' | 'sandbox';
  status: 'sent' | 'delivered' | 'received' | 'failed';
  externalMessageId?: string;
  actorName: string;
  createdAt: string;
}

// 9. VoIP Softphone & Gemini AI Call QA Scorecard
export interface VoipCallQaRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  salesRep: string;
  direction: 'outbound' | 'inbound';
  durationSec: number;
  transcript: string;
  overallScore: number;
  scores: {
    greeting: number;
    discovery: number;
    objectionHandling: number;
    valuePitch: number;
    closing: number;
  };
  sentiment: 'positive' | 'neutral' | 'negative';
  autoSummary: string;
  keyObjections: string[];
  strengths: string[];
  coachingTips: string[];
  nextBestAction: string;
  audioAnalyzed: boolean;
  createdAt: string;
}

// 10. Multi-Channel E-Commerce Sync & Carrier Waybills / COD Reconciliation
export type MarketplaceChannel = 'shopee' | 'tiktok_shop' | 'lazada';
export type CarrierCode = 'ghn' | 'ghtk' | 'viettel_post';
export type WaybillStatus =
  | 'ready_to_pick'
  | 'picking'
  | 'delivering'
  | 'delivered'
  | 'cod_settled'
  | 'returned';

export interface MarketplaceOrderRecord {
  id: string;
  channel: MarketplaceChannel;
  channelOrderSn: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  items: Array<{ sku: string; name: string; qty: number; unitPrice: number }>;
  totalVnd: number;
  codAmountVnd: number;
  platformFeeVnd: number;
  channelStatus: 'unpaid' | 'ready_to_ship' | 'shipping' | 'completed' | 'cancelled';
  stockDeducted: boolean;
  importedToCrm: boolean;
  createdAt: string;
}

export interface CarrierWaybillRecord {
  id: string;
  orderCode: string;
  trackingCode: string;
  carrier: CarrierCode;
  customerName: string;
  customerPhone: string;
  province: string;
  address: string;
  weightGrams: number;
  codAmountVnd: number;
  shippingFeeVnd: number;
  etaDays: string;
  deliveryMode: 'live' | 'sandbox';
  status: WaybillStatus;
  codSettled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CodReconciliationBatch {
  id: string;
  batchCode: string;
  carrier: CarrierCode | 'all';
  waybillIds: string[];
  waybillCount: number;
  totalCodVnd: number;
  totalShippingFeeVnd: number;
  netPayoutVnd: number;
  status: 'reconciled' | 'paid_to_bank';
  actorName: string;
  createdAt: string;
}

// 11. ND123/TT78 Electronic Invoices (MISA / Viettel S-Invoice) & Digital eContract
export type EInvoiceProvider = 'misa_meinvoice' | 'viettel_sinvoice' | 'vnpt_einvoice';

export interface EInvoiceRecord {
  id: string;
  invoiceNumber: string;
  symbol: string;
  cqtCode: string;
  provider: EInvoiceProvider;
  orderCode: string;
  buyerCompany: string;
  buyerTaxCode: string;
  buyerEmail: string;
  buyerAddress: string;
  itemsSummary: string;
  subtotalVnd: number;
  vatRate: number;
  vatAmountVnd: number;
  totalVnd: number;
  deliveryMode: 'live' | 'sandbox';
  xmlHash: string;
  status: 'issued' | 'sent_to_buyer' | 'cancelled';
  issuedBy: string;
  issuedAt: string;
}

export type EContractSignMethod = 'VNPT-CA' | 'FPT-CA' | 'Viettel-CA' | 'OTP-eSign';

export interface EContractRecord {
  id: string;
  contractCode: string;
  title: string;
  orderCode?: string;
  partyAName: string;
  partyATaxCode: string;
  partyBName: string;
  partyBContact: string;
  partyBPhone: string;
  partyBEmail: string;
  partyBTaxCode: string;
  valueVnd: number;
  termsBody: string;
  status: 'draft' | 'sent' | 'signed';
  documentHash: string;
  signedAt?: string;
  signerName?: string;
  signerTitle?: string;
  signMethod?: EContractSignMethod;
  certificateSerial?: string;
  signatureDataUrl?: string;
  signerIp?: string;
  createdBy: string;
  createdAt: string;
}

// 12. Role Workspace Modes, POS Retail, Cashflow P&L, e-Warranty & All-in-One Client Hub
export type RoleWorkspaceMode = 'all' | 'sales' | 'warehouse' | 'accounting';

export interface PosCartItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  costPrice: number;
}

export interface PosReceiptRecord {
  id: string;
  receiptCode: string;
  customerName: string;
  customerPhone: string;
  cashierName: string;
  items: PosCartItem[];
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  totalCostVnd: number;
  paymentMethod: 'cash' | 'vietqr' | 'momo' | 'card';
  receivedVnd: number;
  changeVnd: number;
  note: string;
  createdAt: string;
}

export type CashflowType = 'inflow' | 'outflow';
export type CashflowChannel = 'cash' | 'bank' | 'ewallet';
export type CashflowCategory =
  | 'sales_revenue'
  | 'cod_settlement'
  | 'inventory_purchase'
  | 'ads_marketing'
  | 'shipping_fee'
  | 'payroll_commission'
  | 'operations_rent'
  | 'other';

export interface CashflowEntryRecord {
  id: string;
  voucherCode: string;
  type: CashflowType;
  channel: CashflowChannel;
  category: CashflowCategory;
  title: string;
  amountVnd: number;
  referenceCode?: string;
  counterparty: string;
  actorName: string;
  entryDate: string;
  note: string;
  createdAt: string;
}

export type WarrantyStatus = 'active' | 'in_service' | 'replaced' | 'expired';

export interface WarrantyClaimLog {
  id: string;
  issue: string;
  resolution: string;
  actorName: string;
  createdAt: string;
}

export interface WarrantyRecord {
  id: string;
  warrantyCode: string;
  serialNumber: string;
  orderCode: string;
  productName: string;
  sku: string;
  customerName: string;
  customerPhone: string;
  purchaseDate: string;
  months: number;
  expiryDate: string;
  status: WarrantyStatus;
  claims: WarrantyClaimLog[];
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface ShelfAuditResult {
  overallScore: number;
  brandVisibilityScore: number;
  stockAvailabilityScore: number;
  posmComplianceScore: number;
  verdict: 'pass' | 'warning' | 'fail';
  summary: string;
  detectedStrengths: string[];
  actionItems: string[];
  auditedAt: string;
}

export interface B2BCreditLimitRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  creditLimitVnd: number;
  blockOverLimit: boolean;
  paymentTermDays: number;
  note: string;
  updatedAt: string;
}

export interface VietQrWebhookLogRecord {
  id: string;
  transactionCode: string;
  bankCode: string;
  amountVnd: number;
  memo: string;
  matchedOrderCode?: string;
  customerName?: string;
  status: 'matched' | 'unmatched';
  cashflowVoucherCode?: string;
  receivedAt: string;
}

export type ReturnDisposition = 'restock' | 'defective';

export interface SalesReturnLineItem {
  productId?: string;
  sku: string;
  name: string;
  qty: number;
  unitPriceVnd: number;
  disposition: ReturnDisposition;
}

export interface SalesReturnRecord {
  id: string;
  returnCode: string;
  sourceType: 'pos' | 'order';
  sourceCode: string;
  customerName: string;
  customerPhone: string;
  salesRepName: string;
  items: SalesReturnLineItem[];
  refundAmountVnd: number;
  refundChannel: CashflowChannel;
  commissionClawbackPct: number;
  commissionClawbackVnd: number;
  reason: string;
  restockedUnits: number;
  defectiveUnits: number;
  cashflowVoucherCode?: string;
  actorName: string;
  createdAt: string;
}

export type PromotionRuleType = 'order_threshold_pct' | 'buy_x_get_y' | 'bundle_fixed_vnd';

export interface PromotionRuleRecord {
  id: string;
  code: string;
  name: string;
  type: PromotionRuleType;
  active: boolean;
  minOrderVnd?: number;
  discountPct?: number;
  fixedDiscountVnd?: number;
  buyQty?: number;
  freeQty?: number;
  targetSku?: string;
  targetCategory?: string;
  description: string;
  createdAt: string;
}

export interface ReorderReminderRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  productName: string;
  sku?: string;
  cycleDays: number;
  lastOrderDate: string;
  nextDueDate: string;
  estimatedValueVnd: number;
  notes: string;
  reorderedCount: number;
  updatedAt: string;
}

export interface AiScannedInvoiceLine {
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  unitCostVnd: number;
  matchedProductId?: string;
}

export interface AiScannedPurchaseInvoice {
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmountVnd: number;
  notes: string;
  items: AiScannedInvoiceLine[];
}

export interface PosShiftSessionRecord {
  id: string;
  shiftCode: string;
  cashierName: string;
  status: 'open' | 'closed';
  openingFloatVnd: number;
  cashSalesVnd: number;
  cashRefundsVnd: number;
  expectedCashVnd: number;
  countedCashVnd?: number;
  varianceVnd?: number;
  denominations?: Record<string, number>;
  note?: string;
  openedAt: string;
  closedAt?: string;
}

export interface GiftVoucherRecord {
  id: string;
  code: string;
  name: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrderVnd: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
  createdAt: string;
}

export interface PrepaidWalletTx {
  id: string;
  kind: 'topup' | 'spend';
  amountVnd: number;
  bonusVnd?: number;
  referenceCode?: string;
  note: string;
  actorName: string;
  createdAt: string;
}

export interface PrepaidWalletRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  balanceVnd: number;
  totalTopupVnd: number;
  totalSpentVnd: number;
  transactions: PrepaidWalletTx[];
  updatedAt: string;
}

export interface InventoryForecastItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  costPrice: number;
  salePrice: number;
  sold30d: number;
  dailyVelocity: number;
  daysOfCover: number;
  recommendedOrderQty: number;
  estimatedPoCostVnd: number;
  urgency: 'critical' | 'warning' | 'healthy' | 'overstock';
}

export interface AiExtractedMeetingTask {
  title: string;
  assignee: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate: string;
  notes: string;
}

export type MemberLoyaltyTier = 'new' | 'silver' | 'gold' | 'diamond';

export interface LoyaltyPointTx {
  id: string;
  kind: 'earn' | 'redeem' | 'adjust';
  points: number;
  amountVnd: number;
  referenceCode?: string;
  note: string;
  actorName: string;
  createdAt: string;
}

export interface LoyaltyMemberRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  tier: MemberLoyaltyTier;
  pointsBalance: number;
  lifetimePoints: number;
  lifetimeSpendVnd: number;
  ordersCount: number;
  transactions: LoyaltyPointTx[];
  updatedAt: string;
}

export interface ConsignmentLine {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  sentQty: number;
  soldQty: number;
  returnedQty: number;
}

export interface ConsignmentRecord {
  id: string;
  code: string;
  partnerName: string;
  partnerPhone: string;
  partnerAddress: string;
  commissionPct: number;
  status: 'active' | 'partial' | 'settled';
  items: ConsignmentLine[];
  totalDispatchedVnd: number;
  totalSettledVnd: number;
  notes: string;
  dispatchedAt: string;
  lastSettledAt?: string;
}

export interface PackingItemCheck {
  sku: string;
  name: string;
  expectedQty: number;
  scannedQty: number;
}

export interface PackingSessionRecord {
  id: string;
  packCode: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  carrier: string;
  weightGrams: number;
  dimensionsCm: string;
  items: PackingItemCheck[];
  packerName: string;
  status: 'packed' | 'handed_over';
  manifestCode?: string;
  packedAt: string;
}

export interface HandoverManifestRecord {
  id: string;
  manifestCode: string;
  carrier: string;
  driverName: string;
  driverPhone: string;
  parcelCount: number;
  totalWeightGrams: number;
  packCodes: string[];
  orderCodes: string[];
  createdBy: string;
  createdAt: string;
}

export type ObjectionCategory =
  | 'price'
  | 'think_more'
  | 'competitor'
  | 'shipping'
  | 'trust';

export interface ObjectionScriptRecord {
  id: string;
  category: ObjectionCategory;
  objectionTitle: string;
  customerQuote: string;
  recommendedReply: string;
  followUpQuestion: string;
  usedCount: number;
  wonCount: number;
  createdBy: string;
  updatedAt: string;
}

export interface ProductBundleComponent {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitCostVnd: number;
  unitRetailVnd: number;
}

export interface ProductBundleRecord {
  id: string;
  code: string;
  name: string;
  components: ProductBundleComponent[];
  bundlePriceVnd: number;
  giftNote?: string;
  soldCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LotExpiryRecord {
  id: string;
  lotCode: string;
  productId: string;
  sku: string;
  productName: string;
  warehouseName: string;
  mfgDate: string;
  expiryDate: string;
  initialQty: number;
  remainingQty: number;
  unitCostVnd: number;
  supplierName: string;
  notes: string;
  createdAt: string;
}

export interface SlowStockClearancePlan {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  stockQty: number;
  lockedCapitalVnd: number;
  suggestedDiscountPct: number;
  clearancePriceVnd: number;
  status: 'planned' | 'running' | 'cleared';
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface LiveSessionItem {
  quickCode: string;
  productId: string;
  sku: string;
  name: string;
  livePriceVnd: number;
  unitCostVnd: number;
  allocatedQty: number;
  claimedQty: number;
}

export interface LiveSessionClaim {
  id: string;
  customerName: string;
  customerPhone: string;
  quickCode: string;
  productName: string;
  qty: number;
  unitPriceVnd: number;
  unitCostVnd: number;
  status: 'holding' | 'confirmed' | 'released';
  holdExpiresAt: string;
  createdAt: string;
}

export interface LiveSessionRecord {
  id: string;
  code: string;
  title: string;
  hostName: string;
  channelName: string;
  holdMinutes: number;
  status: 'live' | 'ended';
  items: LiveSessionItem[];
  claims: LiveSessionClaim[];
  startedAt: string;
}

export interface CollaboratorOrderEntry {
  id: string;
  orderCode: string;
  customerName: string;
  orderAmountVnd: number;
  commissionVnd: number;
  status: 'pending' | 'eligible' | 'paid';
  createdAt: string;
  settledAt?: string;
}

export interface CollaboratorRecord {
  id: string;
  code: string;
  name: string;
  phone: string;
  tierLabel: string;
  commissionType: 'percent' | 'fixed';
  commissionValue: number;
  bankInfo: string;
  orders: CollaboratorOrderEntry[];
  totalPaidVnd: number;
  createdAt: string;
}

export type AdChannelKey = 'social' | 'short_video' | 'search' | 'messaging';

export interface AdSpendRecord {
  id: string;
  date: string;
  channel: AdChannelKey;
  campaignName: string;
  spendVnd: number;
  ordersAttributed: number;
  revenueAttributedVnd: number;
  avgMarginPct: number;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface AssetMaintenanceLog {
  id: string;
  date: string;
  description: string;
  costVnd: number;
  vendorName: string;
  actorName: string;
}

export interface FixedAssetRecord {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  location: string;
  assigneeName: string;
  purchaseDate: string;
  purchasePriceVnd: number;
  usefulMonths: number;
  warrantyUntil: string;
  nextMaintenanceDate: string;
  status: 'active' | 'maintenance' | 'retired';
  maintenanceLogs: AssetMaintenanceLog[];
}

export interface StaffAdvanceRecord {
  id: string;
  code: string;
  staffName: string;
  department: string;
  purpose: string;
  requestedVnd: number;
  actualSpentVnd?: number;
  deltaVnd?: number;
  status: 'pending' | 'approved' | 'reconciled';
  receiptNote?: string;
  approvedBy?: string;
  requestedAt: string;
  approvedAt?: string;
  reconciledAt?: string;
}

export type SerialStatus = 'in_stock' | 'sold' | 'warranty' | 'returned';

export interface SerialNumberRecord {
  id: string;
  serialCode: string;
  productId?: string;
  sku: string;
  productName: string;
  batchCode?: string;
  costPriceVnd: number;
  status: SerialStatus;
  customerName?: string;
  customerPhone?: string;
  orderCode?: string;
  soldAt?: string;
  warrantyMonths: number;
  warrantyUntil?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DepositPaymentEntry {
  id: string;
  amountVnd: number;
  method: 'cash' | 'transfer';
  note: string;
  paidAt: string;
  actorName: string;
}

export interface DepositOrderRecord {
  id: string;
  depositCode: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalValueVnd: number;
  depositPaidVnd: number;
  expectedPickupDate: string;
  status: 'holding' | 'completed' | 'cancelled';
  notes: string;
  payments: DepositPaymentEntry[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPayablePayment {
  id: string;
  amountVnd: number;
  channel: 'cash' | 'bank';
  note: string;
  paidAt: string;
  actorName: string;
}

export interface SupplierPayableRecord {
  id: string;
  payableCode: string;
  supplierName: string;
  supplierPhone?: string;
  invoiceRef: string;
  totalAmountVnd: number;
  paidAmountVnd: number;
  dueDate: string;
  notes: string;
  status: 'unpaid' | 'partial' | 'paid';
  payments: SupplierPayablePayment[];
  createdAt: string;
  updatedAt: string;
}

export interface PosExchangeLine {
  productId?: string;
  sku: string;
  name: string;
  qty: number;
  unitPriceVnd: number;
}

export interface PosExchangeRecord {
  id: string;
  exchangeCode: string;
  originalReceiptCode: string;
  customerName: string;
  customerPhone: string;
  returnedItems: PosExchangeLine[];
  replacementItems: PosExchangeLine[];
  returnedTotalVnd: number;
  replacementTotalVnd: number;
  netDifferenceVnd: number; // >0 customer pays more, <0 store refunds
  paymentMethod: 'cash' | 'transfer';
  reason: string;
  actorName: string;
  createdAt: string;
}

export interface CustomerDisplayPayload {
  storeName: string;
  cashierName: string;
  status: 'idle' | 'checkout' | 'paid';
  items: Array<{ name: string; qty: number; unitPrice: number; lineTotal: number }>;
  subtotalVnd: number;
  discountVnd: number;
  grandTotalVnd: number;
  paymentMethod: 'cash' | 'vietqr' | 'card';
  qrImageUrl?: string;
  bankInfo?: string;
  receiptCode?: string;
  updatedAt: string;
}

export type RepairTicketStatus =
  | 'received'
  | 'diagnosing'
  | 'waiting_approval'
  | 'repairing'
  | 'ready'
  | 'delivered';

export interface RepairTimelineEntry {
  id: string;
  status: RepairTicketStatus;
  note: string;
  actorName: string;
  at: string;
}

export interface RepairTicketRecord {
  id: string;
  ticketCode: string;
  customerName: string;
  customerPhone: string;
  deviceName: string;
  serialOrModel: string;
  issueDescription: string;
  accessoriesIncluded: string;
  diagnosisNote: string;
  technicianName: string;
  partsCostVnd: number;
  laborCostVnd: number;
  depositVnd: number;
  promisedDate: string;
  status: RepairTicketStatus;
  customerApprovedQuote: boolean;
  customerApprovedAt?: string;
  timeline: RepairTimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface QrAttendanceStaffStat {
  staffName: string;
  shiftCount: number;
  totalMinutes: number;
  lateCount: number;
  totalLateMinutes: number;
  overtimeMinutes: number;
}

export type TaxEntityType = 'household' | 'company';
export type TaxBusinessSector =
  | 'retail_goods'
  | 'service_fnb'
  | 'manufacturing_transport'
  | 'other';

export interface TaxComplianceSettings {
  entityType: TaxEntityType;
  businessSector: TaxBusinessSector;
  businessName: string;
  taxCode: string;
  vatRatePct: number;
  citRatePct: number;
  annualThresholdVnd: number;
  updatedAt: string;
}

// ── Prepaid Service Packages / Session Punch Cards ──
export interface ServicePackageUsageLog {
  id: string;
  usedAt: string;
  staffName: string;
  note: string;
  sessionsDeducted: number;
}

export interface ServicePackageRecord {
  id: string;
  packageCode: string;
  customerName: string;
  customerPhone: string;
  packageName: string;
  totalSessions: number;
  usedSessions: number;
  priceVnd: number;
  expiryDate: string;
  note: string;
  usageLogs: ServicePackageUsageLog[];
  createdAt: string;
  updatedAt: string;
}

// ── Staff / Technician Time-Slot Dispatch Calendar ──
export type DispatchSlotStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface ResourceDispatchSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startHour: number; // 8..19
  durationHours: number; // 1..4
  technicianName: string;
  customerName: string;
  customerPhone: string;
  serviceTitle: string;
  referenceCode?: string;
  locationNote?: string;
  status: DispatchSlotStatus;
  createdAt: string;
  updatedAt: string;
}

// ── Preventive Maintenance & Periodic Replacement Schedules ──
export interface MaintenanceCycleRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  equipmentName: string;
  serialNumber: string;
  serviceType: string;
  intervalMonths: number;
  lastServicedDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  estimatedFeeVnd: number;
  assignedStaff: string;
  notes: string;
  history: Array<{ date: string; staffName: string; note: string }>;
  createdAt: string;
  updatedAt: string;
}

// ── Petty Cash & Expense Claims with Receipt Photo ──
export type ExpenseClaimStatus = 'pending' | 'approved' | 'rejected';

export interface ExpenseClaimRecord {
  id: string;
  claimCode: string;
  requesterName: string;
  category: 'delivery' | 'supplies' | 'hospitality' | 'travel' | 'utilities' | 'other';
  title: string;
  amountVnd: number;
  expenseDate: string;
  note: string;
  receiptImageDataUrl?: string;
  status: ExpenseClaimStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  postedExpenseId?: string;
  createdAt: string;
}

// ── Multi-Branch & Multi-Warehouse Transfers ──
export interface StoreBranchRecord {
  id: string;
  code: string;
  name: string;
  address: string;
  managerName: string;
  phone: string;
  isMainWarehouse?: boolean;
  createdAt: string;
}

export type BranchTransferStatus = 'pending' | 'in_transit' | 'received' | 'cancelled';

export interface BranchTransferRecord {
  id: string;
  transferCode: string;
  fromBranchId: string;
  toBranchId: string;
  sku: string;
  productName: string;
  quantity: number;
  status: BranchTransferStatus;
  note: string;
  createdBy: string;
  receivedBy?: string;
  createdAt: string;
  updatedAt: string;
}
