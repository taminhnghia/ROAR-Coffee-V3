/**
 * ROAR DOS 4.0 — Production Configuration, 15 Independent Verification States & Commercial Activation Gates
 *
 * Honesty rules:
 * - All 4 feature flags default to `false`.
 * - Configured != Verified: presence of environment variables NEVER marks a service verified.
 * - Security audit status is NEVER hardcoded to `true`; it reflects explicit evidence flags/checks.
 * - Full secrets/API keys are NEVER exposed to client/UI.
 */

export type ProductionServiceStatus =
  | 'configured'
  | 'verified'
  | 'missing_configuration'
  | 'failed'
  | 'disabled';

export interface ProductionFeatureFlags {
  COMMERCIAL_TRANSACTIONS_ENABLED: boolean;
  PAYMENT_ENABLED: boolean;
  EMAIL_ENABLED: boolean;
  EMAIL_INBOUND_ENABLED: boolean;
}

export const DEFAULT_PRODUCTION_FEATURE_FLAGS: Readonly<ProductionFeatureFlags> = Object.freeze({
  COMMERCIAL_TRANSACTIONS_ENABLED: false,
  PAYMENT_ENABLED: false,
  EMAIL_ENABLED: false,
  EMAIL_INBOUND_ENABLED: false,
});

export interface CommercialGateDefinition {
  id: string;
  order: number;
  titleVi: string;
  titleEn: string;
  category: 'infrastructure' | 'payment' | 'email' | 'security' | 'governance';
  descriptionVi: string;
  descriptionEn: string;
  requiredForRealPayment: boolean;
}

export const COMMERCIAL_ACTIVATION_GATES: readonly CommercialGateDefinition[] = [
  {
    id: 'gate_01_production_db',
    order: 1,
    titleVi: 'Cơ sở dữ liệu Production (Supabase PostgreSQL)',
    titleEn: 'Production Database (Supabase PostgreSQL)',
    category: 'infrastructure',
    descriptionVi: 'PostgreSQL/Supabase đã kết nối thực tế, schema migrated và đã chạy transaction probe.',
    descriptionEn: 'PostgreSQL/Supabase connected, schema migrated, and transaction capability verified.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_02_backup_restore',
    order: 2,
    titleVi: 'Sao lưu & Khôi phục đã kiểm thử',
    titleEn: 'Tested Backup & Restore',
    category: 'infrastructure',
    descriptionVi: 'Quy trình sao lưu tự động và diễn tập khôi phục đã được xác nhận.',
    descriptionEn: 'Automated backup procedure and restore drill have been verified.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_03_firebase_auth',
    order: 3,
    titleVi: 'Xác thực Firebase Auth & Phân quyền RBAC',
    titleEn: 'Firebase Auth & RBAC Verified',
    category: 'security',
    descriptionVi: 'Giữ nguyên Firebase Auth, xác minh RS256 server-side và phân quyền deny-by-default.',
    descriptionEn: 'Firebase Auth preserved with server-side RS256 verification and deny-by-default RBAC.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_04_payos_credentials',
    order: 4,
    titleVi: 'Thông tin kết nối payOS hợp lệ',
    titleEn: 'payOS Server Credentials Verified',
    category: 'payment',
    descriptionVi: 'PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY chỉ lưu server-side và đã xác minh.',
    descriptionEn: 'PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY stored server-side and verified.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_05_payos_webhook',
    order: 5,
    titleVi: 'payOS Webhook chữ ký & Idempotency bền vững',
    titleEn: 'payOS Durable Webhook Signature & Idempotency',
    category: 'payment',
    descriptionVi: 'Webhook HMAC-SHA256 chỉ trả HTTP 200 sau khi commit transaction PostgreSQL thành công.',
    descriptionEn: 'HMAC-SHA256 webhook acknowledges HTTP 200 only after durable PostgreSQL commit.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_06_server_pricing',
    order: 6,
    titleVi: 'Tính giá & Kiểm tồn Server-side',
    titleEn: 'Server-side Pricing & Inventory Check',
    category: 'payment',
    descriptionVi: 'Không tin giá tiền từ client; luôn xác minh chủ sở hữu đơn và tính tổng ở backend.',
    descriptionEn: 'Never trust client payment amounts; enforce ownership and server-calculated totals.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_07_refund_controls',
    order: 7,
    titleVi: 'Quy trình Hoàn tiền có phê duyệt',
    titleEn: 'Approval-Gated Refund Controls',
    category: 'payment',
    descriptionVi: 'Không tự động hoàn tiền khi cổng chưa hỗ trợ hoặc chưa có người phê duyệt độc lập.',
    descriptionEn: 'No automatic refund without provider support and independent approver sign-off.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_08_resend_outbound',
    order: 8,
    titleVi: 'Gửi Email giao dịch Resend',
    titleEn: 'Resend Outbound Email Verified',
    category: 'email',
    descriptionVi: 'RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO và hàng đợi Outbox bền vững đã xác minh.',
    descriptionEn: 'RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO and durable outbox queue verified.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_09_resend_inbound',
    order: 9,
    titleVi: 'Nhận Email Inbound & Webhook Svix raw-body',
    titleEn: 'Resend Inbound Email & Raw-Body Svix Webhook',
    category: 'email',
    descriptionVi: 'RESEND_WEBHOOK_SECRET xác minh trên đúng raw bytes và lưu tệp đính kèm vào private Storage.',
    descriptionEn: 'RESEND_WEBHOOK_SECRET verified on exact raw request bytes with private Storage attachments.',
    requiredForRealPayment: false,
  },
  {
    id: 'gate_10_dns_verified',
    order: 10,
    titleVi: 'Xác thực DNS (SPF, DKIM, DMARC, MX)',
    titleEn: 'Email DNS Verified (SPF, DKIM, DMARC, MX)',
    category: 'email',
    descriptionVi: 'Bản ghi SPF/DKIM/DMARC/MX cho mail.roarcoffee.vn và inbox.roarcoffee.vn đã xác minh.',
    descriptionEn: 'SPF/DKIM/DMARC/MX records verified for mail/inbox subdomains without altering root MX.',
    requiredForRealPayment: false,
  },
  {
    id: 'gate_11_security_audit',
    order: 11,
    titleVi: 'Kiểm toán bảo mật & Phụ thuộc đã ký duyệt',
    titleEn: 'Security & Dependency Audit Verified',
    category: 'security',
    descriptionVi: '1 Critical / 7 High advisory đã được xử lý hoặc phê duyệt giảm thiểu rủi ro chính thức.',
    descriptionEn: 'Reported critical/high dependency advisories resolved or formally risk-accepted.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_12_e2e_tested',
    order: 12,
    titleVi: 'Kiểm thử E2E vòng đời đơn hàng & thanh toán',
    titleEn: 'E2E Order-to-Ledger Tests Passed',
    category: 'security',
    descriptionVi: 'Đã vượt qua bộ test tự động bao gồm PostgreSQL TX, payOS, Svix raw-body, auth và RBAC.',
    descriptionEn: 'Automated E2E suite passed covering PG TX, payOS, raw Svix, auth, and RBAC.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_13_flag_enabled',
    order: 13,
    titleVi: 'Bật cờ kích hoạt giao dịch thương mại',
    titleEn: 'Feature Flags Explicitly Enabled',
    category: 'governance',
    descriptionVi: 'COMMERCIAL_TRANSACTIONS_ENABLED và PAYMENT_ENABLED được chủ dự án chủ động bật.',
    descriptionEn: 'COMMERCIAL_TRANSACTIONS_ENABLED and PAYMENT_ENABLED explicitly turned on.',
    requiredForRealPayment: true,
  },
  {
    id: 'gate_14_owner_signoff',
    order: 14,
    titleVi: 'Nghiệm thu & Phê duyệt từ Chủ dự án',
    titleEn: 'Explicit Owner Commercial Sign-Off',
    category: 'governance',
    descriptionVi: 'Chủ dự án đã ký duyệt chuyển sang vận hành thương mại thực tế trên roarcoffee.vn.',
    descriptionEn: 'Owner has explicitly signed off on commercial production activation for roarcoffee.vn.',
    requiredForRealPayment: true,
  },
];

export interface IndependentVerificationCheck {
  key:
    | 'env_configured'
    | 'pg_connected'
    | 'pg_schema_migrated'
    | 'db_tx_verified'
    | 'payment_connected'
    | 'payment_webhook_verified'
    | 'payment_reconciliation_verified'
    | 'email_domain_verified'
    | 'email_sending_verified'
    | 'email_receiving_verified'
    | 'storage_verified'
    | 'backup_verified'
    | 'security_verified'
    | 'vercel_deployment_verified'
    | 'owner_approval';
  labelVi: string;
  labelEn: string;
  configured: boolean;
  verified: boolean;
  status: ProductionServiceStatus;
  evidenceNote: string;
}

export interface EvaluatedGateState {
  id: string;
  order: number;
  titleVi: string;
  titleEn: string;
  category: CommercialGateDefinition['category'];
  status: ProductionServiceStatus;
  passed: boolean;
  requiredForRealPayment: boolean;
  evidenceNote: string;
}

export interface ProductionServiceCard {
  key: string;
  labelVi: string;
  labelEn: string;
  status: ProductionServiceStatus;
  summaryVi: string;
  envVars: Array<{ name: string; configured: boolean; maskedHint: string }>;
}

export type EditorialReadinessState =
  | 'CONFIGURED'
  | 'NOT CONFIGURED'
  | 'VERIFIED'
  | 'NOT VERIFIED'
  | 'BLOCKED';

export interface EditorialReadinessEntry {
  key:
    | 'db_connection'
    | 'migrations_001_004'
    | 'editorial_table_security'
    | 'storage_bucket'
    | 'auth'
    | 'editorial_rbac'
    | 'public_read'
    | 'durable_write'
    | 'media_delivery'
    | 'backup_restore';
  labelVi: string;
  labelEn: string;
  state: EditorialReadinessState;
  detailVi: string;
  envNames: string[];
}

export interface ProductionStatusReport {
  generatedAt: string;
  environment: string;
  domain: string;
  featureFlags: ProductionFeatureFlags;
  commercialTransactionsAllowed: boolean;
  realPaymentAllowed: boolean;
  offlineCommercialAllowed: boolean;
  offlineBlockingReasons: string[];
  realEmailSendingAllowed: boolean;
  inboundEmailAllowed: boolean;
  productionReady: boolean;
  productionActivationLocked: boolean;
  blockingReasons: string[];
  verificationChecks: IndependentVerificationCheck[];
  editorialReadiness: EditorialReadinessEntry[];
  services: ProductionServiceCard[];
  gates: EvaluatedGateState[];
  passedGateCount: number;
  totalGateCount: number;
  requiredGatePassedCount: number;
  requiredGateTotalCount: number;
}

export function parseStrictBooleanEnv(raw: string | undefined | null): boolean {
  const normalized = String(raw ?? '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

export function readProductionFeatureFlags(
  env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}
): ProductionFeatureFlags {
  return {
    COMMERCIAL_TRANSACTIONS_ENABLED: parseStrictBooleanEnv(env.COMMERCIAL_TRANSACTIONS_ENABLED),
    PAYMENT_ENABLED: parseStrictBooleanEnv(env.PAYMENT_ENABLED),
    EMAIL_ENABLED: parseStrictBooleanEnv(env.EMAIL_ENABLED),
    EMAIL_INBOUND_ENABLED: parseStrictBooleanEnv(env.EMAIL_INBOUND_ENABLED),
  };
}

export function maskSecretValue(raw: string | undefined | null): string {
  const v = String(raw ?? '').trim();
  if (!v) return 'Not set';
  if (v.length <= 6) return '••••••';
  if (v.length <= 12) return `${v.slice(0, 2)}••••${v.slice(-2)}`;
  return `${v.slice(0, 4)}••••••${v.slice(-4)} (${v.length} chars)`;
}

function isNonPlaceholder(raw: string | undefined | null): boolean {
  const v = String(raw ?? '').trim();
  if (!v) return false;
  const lower = v.toLowerCase();
  if (
    lower.includes('placeholder') ||
    lower.includes('your_') ||
    lower.includes('replace_with') ||
    lower === 'changeme' ||
    lower === 'example'
  ) {
    return false;
  }
  return true;
}

export interface GateEvaluationContext {
  env?: Record<string, string | undefined>;
  pgConnected?: boolean;
  pgSchemaMigrated?: boolean;
  dbTransactionVerified?: boolean;
  editorialSchemaMigrated?: boolean;
  editorialTableReady?: boolean;
  editorialPublicViewReady?: boolean;
  editorialMediaTableReady?: boolean;
  editorialColumnPrivacyVerified?: boolean;
  firebaseVerified?: boolean;
  storageVerified?: boolean;
  payosVerified?: boolean;
  webhookVerified?: boolean;
  reconciliationVerified?: boolean;
  dnsVerified?: boolean;
  emailSendingVerified?: boolean;
  emailReceivingVerified?: boolean;
  backupVerified?: boolean;
  securityAuditVerified?: boolean;
  e2eTestsPassed?: boolean;
  vercelDeploymentVerified?: boolean;
  ownerSignoffApproved?: boolean;
}

export function evaluateProductionStatus(ctx: GateEvaluationContext = {}): ProductionStatusReport {
  const env = ctx.env ?? (typeof process !== 'undefined' ? process.env : {});
  const flags = readProductionFeatureFlags(env);

  const hasSupabaseUrl = isNonPlaceholder(env.SUPABASE_URL);
  const hasSupabaseAnon = isNonPlaceholder(env.SUPABASE_ANON_KEY);
  const hasSupabaseService = isNonPlaceholder(env.SUPABASE_SERVICE_ROLE_KEY);
  const hasSupabaseDbUrl = isNonPlaceholder(env.SUPABASE_DB_URL || env.DATABASE_URL);
  const hasStorageBucket = isNonPlaceholder(env.SUPABASE_STORAGE_BUCKET);
  const hasFirebaseProject = isNonPlaceholder(env.VITE_FIREBASE_PROJECT_ID || env.FIREBASE_PROJECT_ID);

  const hasPayosClient = isNonPlaceholder(env.PAYOS_CLIENT_ID);
  const hasPayosApiKey = isNonPlaceholder(env.PAYOS_API_KEY);
  const hasPayosChecksum = isNonPlaceholder(env.PAYOS_CHECKSUM_KEY);
  const payosConfigured = hasPayosClient && hasPayosApiKey && hasPayosChecksum;

  const hasResendKey = isNonPlaceholder(env.RESEND_API_KEY);
  const hasEmailFrom = isNonPlaceholder(env.EMAIL_FROM);
  const hasEmailReplyTo = isNonPlaceholder(env.EMAIL_REPLY_TO);
  const emailOutboundConfigured = hasResendKey && hasEmailFrom;

  const hasResendWebhookSecret = isNonPlaceholder(env.RESEND_WEBHOOK_SECRET);
  const hasInboundDomain = isNonPlaceholder(env.EMAIL_INBOUND_DOMAIN);
  const emailInboundConfigured = hasResendKey && hasResendWebhookSecret && hasInboundDomain;

  const hasAuthSecret = String(env.AUTH_SECRET || '').trim().length >= 32;

  // Independently verified states — NEVER infer verified from env var presence alone
  const pgConnected = Boolean(ctx.pgConnected);
  const pgSchemaMigrated = Boolean(ctx.pgSchemaMigrated);
  const dbTxVerified = Boolean(ctx.dbTransactionVerified);
  const dbFullyVerified = pgConnected && pgSchemaMigrated && dbTxVerified;
  const storageVerified = Boolean(ctx.storageVerified);
  const payosVerified = payosConfigured && Boolean(ctx.payosVerified);
  const webhookVerified = Boolean(ctx.webhookVerified || parseStrictBooleanEnv(env.PAYOS_WEBHOOK_VERIFIED));
  const reconciliationVerified = Boolean(ctx.reconciliationVerified || parseStrictBooleanEnv(env.ROAR_RECONCILIATION_VERIFIED));
  const dnsVerified = Boolean(ctx.dnsVerified || parseStrictBooleanEnv(env.ROAR_EMAIL_DNS_VERIFIED));
  const emailSendingVerified = Boolean(ctx.emailSendingVerified || parseStrictBooleanEnv(env.ROAR_EMAIL_SEND_VERIFIED));
  const emailReceivingVerified = Boolean(ctx.emailReceivingVerified || parseStrictBooleanEnv(env.ROAR_EMAIL_INBOUND_VERIFIED));
  const backupVerified = Boolean(ctx.backupVerified || parseStrictBooleanEnv(env.ROAR_BACKUP_RESTORE_VERIFIED));
  // NEVER hardcoded true!
  const securityVerified = Boolean(
    hasAuthSecret && (ctx.securityAuditVerified || parseStrictBooleanEnv(env.ROAR_SECURITY_AUDIT_VERIFIED))
  );
  const vercelVerified = Boolean(ctx.vercelDeploymentVerified || parseStrictBooleanEnv(env.ROAR_VERCEL_DEPLOY_VERIFIED));
  const e2ePassed = Boolean(ctx.e2eTestsPassed || parseStrictBooleanEnv(env.ROAR_E2E_VERIFIED));
  const ownerSignoff = Boolean(ctx.ownerSignoffApproved || parseStrictBooleanEnv(env.ROAR_OWNER_PRODUCTION_APPROVED));

  const envConfigured = hasSupabaseDbUrl && payosConfigured && emailOutboundConfigured && hasAuthSecret;

  const verificationChecks: IndependentVerificationCheck[] = [
    {
      key: 'env_configured',
      labelVi: 'Biến môi trường cấu hình đủ',
      labelEn: 'Environment configured',
      configured: envConfigured,
      verified: envConfigured,
      status: envConfigured ? 'configured' : 'missing_configuration',
      evidenceNote: envConfigured ? 'Core DB, payOS, Resend, and AUTH_SECRET vars present.' : 'One or more required production env vars missing.',
    },
    {
      key: 'pg_connected',
      labelVi: 'PostgreSQL kết nối thực tế',
      labelEn: 'PostgreSQL connected',
      configured: hasSupabaseDbUrl,
      verified: pgConnected,
      status: pgConnected ? 'verified' : hasSupabaseDbUrl ? 'configured' : 'missing_configuration',
      evidenceNote: pgConnected ? 'Authenticated SQL query succeeded.' : 'Run probe with SUPABASE_DB_URL to verify live SQL connectivity.',
    },
    {
      key: 'pg_schema_migrated',
      labelVi: 'PostgreSQL schema đã migrate',
      labelEn: 'PostgreSQL schema migrated',
      configured: hasSupabaseDbUrl,
      verified: pgSchemaMigrated,
      status: pgSchemaMigrated ? 'verified' : hasSupabaseDbUrl ? 'configured' : 'missing_configuration',
      evidenceNote: pgSchemaMigrated ? '001/002/003 migrations verified in roar_schema_migrations.' : 'Apply supabase/migrations/001, 002, and 003.',
    },
    {
      key: 'db_tx_verified',
      labelVi: 'Transaction DB đã xác minh',
      labelEn: 'Database transaction verified',
      configured: hasSupabaseDbUrl,
      verified: dbTxVerified,
      status: dbTxVerified ? 'verified' : hasSupabaseDbUrl ? 'configured' : 'missing_configuration',
      evidenceNote: dbTxVerified ? 'BEGIN/INSERT/SELECT/COMMIT probe passed.' : 'Requires verified PostgreSQL pool connection.',
    },
    {
      key: 'payment_connected',
      labelVi: 'Cổng payOS đã kết nối',
      labelEn: 'Payment provider connected',
      configured: payosConfigured,
      verified: payosVerified,
      status: payosVerified ? 'verified' : payosConfigured ? 'configured' : 'missing_configuration',
      evidenceNote: payosVerified ? 'payOS credentials verified.' : 'Configure PAYOS_* keys and run authenticated live probe.',
    },
    {
      key: 'payment_webhook_verified',
      labelVi: 'payOS Webhook đã xác minh',
      labelEn: 'Payment webhook verified',
      configured: hasPayosChecksum,
      verified: webhookVerified,
      status: webhookVerified ? 'verified' : hasPayosChecksum ? 'configured' : 'missing_configuration',
      evidenceNote: webhookVerified ? 'Durable HMAC webhook test passed.' : 'Pending live webhook delivery test against PostgreSQL.',
    },
    {
      key: 'payment_reconciliation_verified',
      labelVi: 'Đối soát thanh toán đã xác minh',
      labelEn: 'Payment reconciliation verified',
      configured: payosConfigured,
      verified: reconciliationVerified,
      status: reconciliationVerified ? 'verified' : 'missing_configuration',
      evidenceNote: reconciliationVerified ? 'Ledger/order reconciliation verified.' : 'Complete staging reconciliation drill.',
    },
    {
      key: 'email_domain_verified',
      labelVi: 'Domain Email (DNS) đã xác minh',
      labelEn: 'Email domain verified',
      configured: isNonPlaceholder(env.EMAIL_SENDING_DOMAIN),
      verified: dnsVerified,
      status: dnsVerified ? 'verified' : isNonPlaceholder(env.EMAIL_SENDING_DOMAIN) ? 'configured' : 'missing_configuration',
      evidenceNote: dnsVerified ? 'SPF/DKIM/DMARC/MX verified.' : 'Verify DNS in Resend dashboard.',
    },
    {
      key: 'email_sending_verified',
      labelVi: 'Gửi Email outbound đã xác minh',
      labelEn: 'Email sending verified',
      configured: emailOutboundConfigured,
      verified: emailSendingVerified,
      status: emailSendingVerified ? 'verified' : emailOutboundConfigured ? 'configured' : 'missing_configuration',
      evidenceNote: emailSendingVerified ? 'Resend outbound test delivered.' : 'Complete live outbound delivery verification.',
    },
    {
      key: 'email_receiving_verified',
      labelVi: 'Nhận Email inbound đã xác minh',
      labelEn: 'Email receiving verified',
      configured: emailInboundConfigured,
      verified: emailReceivingVerified,
      status: emailReceivingVerified ? 'verified' : emailInboundConfigured ? 'configured' : 'missing_configuration',
      evidenceNote: emailReceivingVerified ? 'Inbound Svix + Resend API fetch verified.' : 'Verify MX + raw Svix webhook delivery.',
    },
    {
      key: 'storage_verified',
      labelVi: 'Supabase Storage (private) đã xác minh',
      labelEn: 'Storage verified',
      configured: hasSupabaseUrl && hasSupabaseService && hasStorageBucket,
      verified: storageVerified,
      status: storageVerified ? 'verified' : hasStorageBucket ? 'configured' : 'missing_configuration',
      evidenceNote: storageVerified ? 'Private bucket access verified.' : 'Run probe to verify bucket exists and is private.',
    },
    {
      key: 'backup_verified',
      labelVi: 'Sao lưu & Khôi phục đã xác minh',
      labelEn: 'Backup verified',
      configured: false,
      verified: backupVerified,
      status: backupVerified ? 'verified' : 'missing_configuration',
      evidenceNote: backupVerified ? 'Restore drill verified.' : 'Verify production PG backup & restore drill.',
    },
    {
      key: 'security_verified',
      labelVi: 'Bảo mật & Advisory đã xác minh',
      labelEn: 'Security verified',
      configured: hasAuthSecret,
      verified: securityVerified,
      status: securityVerified ? 'verified' : hasAuthSecret ? 'configured' : 'missing_configuration',
      evidenceNote: securityVerified
        ? 'AUTH_SECRET + formal security review sign-off verified.'
        : hasAuthSecret
          ? 'AUTH_SECRET set; formal sign-off on dependency advisories pending (ROAR_SECURITY_AUDIT_VERIFIED=false).'
          : 'AUTH_SECRET >= 32 chars missing.',
    },
    {
      key: 'vercel_deployment_verified',
      labelVi: 'Triển khai Vercel đã xác minh',
      labelEn: 'Vercel deployment verified',
      configured: Boolean(env.VERCEL),
      verified: vercelVerified,
      status: vercelVerified ? 'verified' : env.VERCEL ? 'configured' : 'missing_configuration',
      evidenceNote: vercelVerified ? 'Production roarcoffee.vn deployment verified.' : 'Verify deployed bundle & webhooks on roarcoffee.vn.',
    },
    {
      key: 'owner_approval',
      labelVi: 'Phê duyệt của Chủ dự án',
      labelEn: 'Owner approval',
      configured: ownerSignoff,
      verified: ownerSignoff,
      status: ownerSignoff ? 'verified' : 'disabled',
      evidenceNote: ownerSignoff ? 'Owner sign-off recorded.' : 'Awaiting explicit ROAR_OWNER_PRODUCTION_APPROVED=true.',
    },
  ];

  const dbStatus: ProductionServiceStatus = dbFullyVerified
    ? 'verified'
    : hasSupabaseDbUrl
      ? 'configured'
      : 'missing_configuration';
  const firebaseStatus: ProductionServiceStatus = ctx.firebaseVerified
    ? 'verified'
    : hasFirebaseProject
      ? 'configured'
      : 'missing_configuration';
  const storageStatus: ProductionServiceStatus = storageVerified
    ? 'verified'
    : hasSupabaseUrl && hasSupabaseService && hasStorageBucket
      ? 'configured'
      : 'missing_configuration';
  const payosStatus: ProductionServiceStatus = !payosConfigured
    ? 'missing_configuration'
    : !flags.PAYMENT_ENABLED
      ? 'disabled'
      : payosVerified
        ? 'verified'
        : 'configured';
  const emailOutStatus: ProductionServiceStatus = !emailOutboundConfigured
    ? 'missing_configuration'
    : !flags.EMAIL_ENABLED
      ? 'disabled'
      : emailSendingVerified
        ? 'verified'
        : 'configured';
  const emailInStatus: ProductionServiceStatus = !emailInboundConfigured
    ? 'missing_configuration'
    : !flags.EMAIL_INBOUND_ENABLED
      ? 'disabled'
      : emailReceivingVerified
        ? 'verified'
        : 'configured';

  const gateMap: Record<string, { status: ProductionServiceStatus; passed: boolean; note: string }> = {
    gate_01_production_db: {
      status: dbStatus,
      passed: dbFullyVerified,
      note: dbFullyVerified
        ? 'PostgreSQL connected, schema migrated, and transaction verified.'
        : hasSupabaseDbUrl
          ? 'SUPABASE_DB_URL configured; awaiting verified SQL connection, schema & TX probe.'
          : 'Missing SUPABASE_DB_URL / DATABASE_URL.',
    },
    gate_02_backup_restore: {
      status: backupVerified ? 'verified' : 'missing_configuration',
      passed: backupVerified,
      note: backupVerified ? 'Backup & restore drill verified.' : 'Verify restore drill before live activation.',
    },
    gate_03_firebase_auth: {
      status: ctx.firebaseVerified ? 'verified' : hasFirebaseProject ? 'configured' : 'missing_configuration',
      passed: Boolean(ctx.firebaseVerified || parseStrictBooleanEnv(env.ROAR_AUTH_VERIFIED)),
      note: ctx.firebaseVerified || parseStrictBooleanEnv(env.ROAR_AUTH_VERIFIED)
        ? 'Firebase Auth RS256 verification and UID binding verified.'
        : 'Configured; pending live Firebase RS256 + UID binding acceptance test (ROAR_AUTH_VERIFIED=false).',
    },
    gate_04_payos_credentials: {
      status: !payosConfigured ? 'missing_configuration' : payosVerified ? 'verified' : 'configured',
      passed: payosVerified,
      note: payosVerified ? 'payOS credentials verified.' : 'Configure and verify PAYOS_* credentials.',
    },
    gate_05_payos_webhook: {
      status: webhookVerified ? 'verified' : hasPayosChecksum ? 'configured' : 'missing_configuration',
      passed: webhookVerified,
      note: webhookVerified ? 'Durable HMAC webhook verified.' : 'Verify live webhook commit path against PostgreSQL.',
    },
    gate_06_server_pricing: {
      status: parseStrictBooleanEnv(env.ROAR_PRICING_VERIFIED) ? 'verified' : 'configured',
      passed: parseStrictBooleanEnv(env.ROAR_PRICING_VERIFIED),
      note: parseStrictBooleanEnv(env.ROAR_PRICING_VERIFIED)
        ? 'Approved product, pricing, and inventory baseline verified.'
        : 'Implemented server-side; awaiting owner pricing/inventory sign-off (ROAR_PRICING_VERIFIED=false).',
    },
    gate_07_refund_controls: {
      status: parseStrictBooleanEnv(env.ROAR_REFUND_CONTROLS_VERIFIED) ? 'verified' : 'configured',
      passed: parseStrictBooleanEnv(env.ROAR_REFUND_CONTROLS_VERIFIED),
      note: parseStrictBooleanEnv(env.ROAR_REFUND_CONTROLS_VERIFIED)
        ? 'Approval-gated refund workflow verified.'
        : 'Implemented with separation of duties; awaiting staging verification (ROAR_REFUND_CONTROLS_VERIFIED=false).',
    },
    gate_08_resend_outbound: {
      status: emailOutStatus,
      passed: emailOutboundConfigured && flags.EMAIL_ENABLED && emailSendingVerified,
      note: emailSendingVerified ? 'Resend outbound verified.' : 'Verify outbound delivery with EMAIL_ENABLED=true.',
    },
    gate_09_resend_inbound: {
      status: emailInStatus,
      passed: emailInboundConfigured && flags.EMAIL_INBOUND_ENABLED && emailReceivingVerified,
      note: emailReceivingVerified ? 'Inbound raw-body Svix & private Storage verified.' : 'Pending inbound webhook verification.',
    },
    gate_10_dns_verified: {
      status: dnsVerified ? 'verified' : 'missing_configuration',
      passed: dnsVerified,
      note: dnsVerified ? 'DNS records verified.' : 'Verify SPF/DKIM/DMARC/MX for mail/inbox subdomains.',
    },
    gate_11_security_audit: {
      status: securityVerified ? 'verified' : hasAuthSecret ? 'configured' : 'missing_configuration',
      passed: securityVerified,
      note: securityVerified ? 'Security audit & dependency review signed off.' : 'Pending formal security audit verification (not hardcoded).',
    },
    gate_12_e2e_tested: {
      status: e2ePassed ? 'verified' : 'missing_configuration',
      passed: e2ePassed,
      note: e2ePassed ? 'E2E automated acceptance tests verified.' : 'Run full E2E suite & record ROAR_E2E_VERIFIED=true.',
    },
    gate_13_flag_enabled: {
      status: flags.COMMERCIAL_TRANSACTIONS_ENABLED && flags.PAYMENT_ENABLED ? 'configured' : 'disabled',
      passed: flags.COMMERCIAL_TRANSACTIONS_ENABLED && flags.PAYMENT_ENABLED,
      note:
        flags.COMMERCIAL_TRANSACTIONS_ENABLED && flags.PAYMENT_ENABLED
          ? 'Commercial & payment flags enabled.'
          : 'Locked OFF by default.',
    },
    gate_14_owner_signoff: {
      status: ownerSignoff ? 'verified' : 'disabled',
      passed: ownerSignoff,
      note: ownerSignoff ? 'Owner sign-off recorded.' : 'Awaiting explicit owner approval.',
    },
  };

  const gates: EvaluatedGateState[] = COMMERCIAL_ACTIVATION_GATES.map((def) => {
    const res = gateMap[def.id];
    return {
      id: def.id,
      order: def.order,
      titleVi: def.titleVi,
      titleEn: def.titleEn,
      category: def.category,
      status: res.status,
      passed: res.passed,
      requiredForRealPayment: def.requiredForRealPayment,
      evidenceNote: res.note,
    };
  });

  const requiredGates = gates.filter((g) => g.requiredForRealPayment);
  const requiredGatePassedCount = requiredGates.filter((g) => g.passed).length;
  const passedGateCount = gates.filter((g) => g.passed).length;

  const blockingReasons: string[] = [];
  if (!flags.COMMERCIAL_TRANSACTIONS_ENABLED) blockingReasons.push('COMMERCIAL_TRANSACTIONS_ENABLED is false');
  if (!flags.PAYMENT_ENABLED) blockingReasons.push('PAYMENT_ENABLED is false');
  for (const g of requiredGates) {
    if (!g.passed && g.id !== 'gate_13_flag_enabled') {
      blockingReasons.push(`${g.id}: ${g.evidenceNote}`);
    }
  }

  const realPaymentAllowed =
    flags.COMMERCIAL_TRANSACTIONS_ENABLED &&
    flags.PAYMENT_ENABLED &&
    payosConfigured &&
    dbFullyVerified &&
    securityVerified &&
    ownerSignoff &&
    blockingReasons.length === 0;

  // Offline/manual commercial methods (COD, manual bank transfer, B2B credit) must ALSO pass all
  // applicable commercial gates — never enabled solely by environment flags.
  const OFFLINE_REQUIRED_GATE_IDS = new Set([
    'gate_01_production_db',
    'gate_02_backup_restore',
    'gate_03_firebase_auth',
    'gate_06_server_pricing',
    'gate_07_refund_controls',
    'gate_11_security_audit',
    'gate_12_e2e_tested',
    'gate_14_owner_signoff',
  ]);
  const offlineBlockingReasons: string[] = [];
  if (!flags.COMMERCIAL_TRANSACTIONS_ENABLED) {
    offlineBlockingReasons.push('COMMERCIAL_TRANSACTIONS_ENABLED is false');
  }
  for (const g of gates) {
    if (OFFLINE_REQUIRED_GATE_IDS.has(g.id) && !g.passed) {
      offlineBlockingReasons.push(`${g.id}: ${g.evidenceNote}`);
    }
  }
  const offlineCommercialAllowed =
    flags.COMMERCIAL_TRANSACTIONS_ENABLED &&
    dbFullyVerified &&
    securityVerified &&
    ownerSignoff &&
    offlineBlockingReasons.length === 0;

  const services: ProductionServiceCard[] = [
    {
      key: 'database',
      labelVi: 'PostgreSQL (Supabase)',
      labelEn: 'PostgreSQL (Supabase)',
      status: dbStatus,
      summaryVi: dbFullyVerified
        ? 'Đã kết nối, migrated & xác minh transaction.'
        : 'Chưa xác minh đầy đủ kết nối SQL / migration / transaction.',
      envVars: [
        { name: 'SUPABASE_URL', configured: hasSupabaseUrl, maskedHint: maskSecretValue(env.SUPABASE_URL) },
        { name: 'SUPABASE_ANON_KEY', configured: hasSupabaseAnon, maskedHint: maskSecretValue(env.SUPABASE_ANON_KEY) },
        { name: 'SUPABASE_SERVICE_ROLE_KEY', configured: hasSupabaseService, maskedHint: maskSecretValue(env.SUPABASE_SERVICE_ROLE_KEY) },
        { name: 'SUPABASE_DB_URL', configured: hasSupabaseDbUrl, maskedHint: maskSecretValue(env.SUPABASE_DB_URL || env.DATABASE_URL) },
      ],
    },
    {
      key: 'firebase',
      labelVi: 'Firebase Auth (RS256)',
      labelEn: 'Firebase Auth (RS256)',
      status: firebaseStatus,
      summaryVi: 'Giữ nguyên Firebase Auth và xác minh chữ ký RS256 phía server.',
      envVars: [
        {
          name: 'VITE_FIREBASE_PROJECT_ID',
          configured: hasFirebaseProject,
          maskedHint: maskSecretValue(env.VITE_FIREBASE_PROJECT_ID || env.FIREBASE_PROJECT_ID),
        },
      ],
    },
    {
      key: 'storage',
      labelVi: 'Supabase Storage (Private)',
      labelEn: 'Supabase Storage (Private)',
      status: storageStatus,
      summaryVi: storageVerified ? 'Bucket private đã xác minh.' : 'Chờ xác minh bucket tồn tại và ở chế độ private.',
      envVars: [
        { name: 'SUPABASE_STORAGE_BUCKET', configured: hasStorageBucket, maskedHint: maskSecretValue(env.SUPABASE_STORAGE_BUCKET) },
      ],
    },
    {
      key: 'payment_provider',
      labelVi: 'payOS VietQR',
      labelEn: 'payOS VietQR',
      status: payosStatus,
      summaryVi: realPaymentAllowed ? 'Sẵn sàng giao dịch thương mại.' : 'Đang khóa an toàn (cần đủ 14 cổng & cờ kích hoạt).',
      envVars: [
        { name: 'PAYOS_CLIENT_ID', configured: hasPayosClient, maskedHint: maskSecretValue(env.PAYOS_CLIENT_ID) },
        { name: 'PAYOS_API_KEY', configured: hasPayosApiKey, maskedHint: maskSecretValue(env.PAYOS_API_KEY) },
        { name: 'PAYOS_CHECKSUM_KEY', configured: hasPayosChecksum, maskedHint: maskSecretValue(env.PAYOS_CHECKSUM_KEY) },
      ],
    },
    {
      key: 'email_sending',
      labelVi: 'Resend Outbound',
      labelEn: 'Resend Outbound',
      status: emailOutStatus,
      summaryVi: 'Gửi qua mail.roarcoffee.vn với hàng đợi Outbox bền vững.',
      envVars: [
        { name: 'RESEND_API_KEY', configured: hasResendKey, maskedHint: maskSecretValue(env.RESEND_API_KEY) },
        { name: 'EMAIL_FROM', configured: hasEmailFrom, maskedHint: maskSecretValue(env.EMAIL_FROM) },
        { name: 'EMAIL_REPLY_TO', configured: hasEmailReplyTo, maskedHint: maskSecretValue(env.EMAIL_REPLY_TO) },
      ],
    },
    {
      key: 'email_receiving',
      labelVi: 'Resend Inbound',
      labelEn: 'Resend Inbound',
      status: emailInStatus,
      summaryVi: 'Nhận qua inbox.roarcoffee.vn, xác minh raw-body Svix & lọc HTML.',
      envVars: [
        { name: 'RESEND_WEBHOOK_SECRET', configured: hasResendWebhookSecret, maskedHint: maskSecretValue(env.RESEND_WEBHOOK_SECRET) },
        { name: 'EMAIL_INBOUND_DOMAIN', configured: hasInboundDomain, maskedHint: maskSecretValue(env.EMAIL_INBOUND_DOMAIN) },
      ],
    },
    {
      key: 'security',
      labelVi: 'Bảo mật & Advisory',
      labelEn: 'Security & Advisories',
      status: securityVerified ? 'verified' : hasAuthSecret ? 'configured' : 'missing_configuration',
      summaryVi: securityVerified ? 'Đã xác minh bảo mật.' : 'Không hardcode verified — cần phê duyệt báo cáo bảo mật.',
      envVars: [
        { name: 'AUTH_SECRET', configured: hasAuthSecret, maskedHint: maskSecretValue(env.AUTH_SECRET) },
      ],
    },
  ];

  const hasEditorialEditors = isNonPlaceholder(env.ROAR_EDITORIAL_EDITORS);
  const hasEditorialPublishers = isNonPlaceholder(env.ROAR_EDITORIAL_PUBLISHERS);
  const hasAdminEmails = isNonPlaceholder(env.ROAR_FIREBASE_ADMIN_EMAILS);
  const editorialSchemaMigrated = Boolean(ctx.editorialSchemaMigrated);
  const editorialTableReady = Boolean(ctx.editorialTableReady);
  const editorialPublicViewReady = Boolean(ctx.editorialPublicViewReady);
  const editorialMediaTableReady = Boolean(ctx.editorialMediaTableReady);
  const editorialColumnPrivacyVerified = Boolean(ctx.editorialColumnPrivacyVerified);
  const storageConfigured = hasSupabaseUrl && hasSupabaseService && hasStorageBucket;

  const editorialReadiness: EditorialReadinessEntry[] = [
    {
      key: 'db_connection',
      labelVi: 'Kết nối PostgreSQL',
      labelEn: 'PostgreSQL Connection',
      state: pgConnected ? 'VERIFIED' : hasSupabaseDbUrl ? 'CONFIGURED' : 'NOT CONFIGURED',
      detailVi: pgConnected
        ? 'Đã kết nối SQL xác thực thành công.'
        : hasSupabaseDbUrl
          ? 'Đã có biến kết nối; cần chạy Probe để xác minh thực tế.'
          : 'Chưa cấu hình SUPABASE_DB_URL.',
      envNames: ['SUPABASE_DB_URL', 'ROAR_PRIMARY_DB'],
    },
    {
      key: 'migrations_001_004',
      labelVi: 'Migration 001 → 004 (Bao gồm Bản tin)',
      labelEn: 'Migrations 001 → 004 (incl. Bulletin)',
      state:
        pgConnected && editorialSchemaMigrated
          ? 'VERIFIED'
          : pgConnected && pgSchemaMigrated && !editorialSchemaMigrated
            ? 'BLOCKED'
            : hasSupabaseDbUrl
              ? 'NOT VERIFIED'
              : 'NOT CONFIGURED',
      detailVi: editorialSchemaMigrated
        ? 'Đủ cả 4 migration 001 -> 002 -> 003 -> 004 trong roar_schema_migrations.'
        : pgConnected && pgSchemaMigrated
          ? 'CSDL lõi (001-003) đã có nhưng còn thiếu migration 004_roar_market_bulletin.'
          : 'Chưa xác minh chuỗi migration 001 -> 002 -> 003 -> 004.',
      envNames: ['SUPABASE_DB_URL'],
    },
    {
      key: 'editorial_table_security',
      labelVi: 'Bảng bài viết, RLS & Public View bảo mật cột',
      labelEn: 'Editorial Table, RLS & Column-Safe View',
      state: editorialColumnPrivacyVerified
        ? 'VERIFIED'
        : editorialTableReady && !editorialPublicViewReady
          ? 'BLOCKED'
          : editorialSchemaMigrated
            ? 'NOT VERIFIED'
            : 'NOT CONFIGURED',
      detailVi: editorialColumnPrivacyVerified
        ? 'Bảng gốc đã khóa RLS + thu hồi SELECT trực tiếp; view công khai chỉ lộ cột an toàn.'
        : 'Cần migration 004 bản bảo mật (thu hồi quyền bảng gốc và tạo roar_editorial_articles_public).',
      envNames: ['SUPABASE_DB_URL'],
    },
    {
      key: 'storage_bucket',
      labelVi: 'Private Storage Bucket (ảnh bìa editorial/)',
      labelEn: 'Private Storage Bucket (editorial/)',
      state: storageVerified ? 'VERIFIED' : storageConfigured ? 'CONFIGURED' : 'NOT CONFIGURED',
      detailVi: storageVerified
        ? 'Bucket private đã xác minh; ảnh bản nháp không lộ công khai.'
        : storageConfigured
          ? 'Đã cấu hình biến Storage; cần chạy Probe xác nhận bucket là PRIVATE.'
          : 'Chưa cấu hình SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_STORAGE_BUCKET.',
      envNames: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_BUCKET'],
    },
    {
      key: 'auth',
      labelVi: 'Xác thực Firebase Auth (RS256)',
      labelEn: 'Firebase Auth (RS256)',
      state: ctx.firebaseVerified || parseStrictBooleanEnv(env.ROAR_AUTH_VERIFIED)
        ? 'VERIFIED'
        : hasFirebaseProject
          ? 'CONFIGURED'
          : 'NOT CONFIGURED',
      detailVi: hasFirebaseProject
        ? 'Giữ nguyên Firebase Auth; cần hoàn tất kiểm thử RS256 thực tế.'
        : 'Chưa cấu hình VITE_FIREBASE_PROJECT_ID.',
      envNames: ['VITE_FIREBASE_PROJECT_ID', 'ROAR_AUTH_VERIFIED'],
    },
    {
      key: 'editorial_rbac',
      labelVi: 'Phân quyền biên tập & xuất bản (RBAC)',
      labelEn: 'Editorial & Publisher RBAC',
      state:
        hasAdminEmails && hasEditorialPublishers
          ? 'CONFIGURED'
          : hasAdminEmails || hasEditorialEditors
            ? 'NOT VERIFIED'
            : 'NOT CONFIGURED',
      detailVi: hasEditorialPublishers
        ? 'Đã cấu hình danh sách editor/publisher riêng trên server (deny-by-default).'
        : 'Chưa đặt ROAR_EDITORIAL_PUBLISHERS (hiện chỉ Super Admin mới có quyền xuất bản).',
      envNames: ['ROAR_FIREBASE_ADMIN_EMAILS', 'ROAR_EDITORIAL_EDITORS', 'ROAR_EDITORIAL_PUBLISHERS'],
    },
    {
      key: 'public_read',
      labelVi: 'Đọc công khai bản tin đã xuất bản',
      labelEn: 'Public Published Read Path',
      state: editorialColumnPrivacyVerified && pgConnected ? 'VERIFIED' : hasSupabaseDbUrl ? 'NOT VERIFIED' : 'NOT CONFIGURED',
      detailVi: editorialColumnPrivacyVerified && pgConnected
        ? 'API & OG chỉ trả các bài published = true AND workflow_status = published.'
        : 'Chờ hoàn tất migration 004 & xác minh kết nối PostgreSQL.',
      envNames: ['SUPABASE_DB_URL'],
    },
    {
      key: 'durable_write',
      labelVi: 'Ghi bền vững CMS (không phụ thuộc redeploy)',
      labelEn: 'Durable CMS Write Path',
      state: pgConnected && editorialSchemaMigrated && dbTxVerified
        ? 'VERIFIED'
        : pgConnected && !editorialSchemaMigrated
          ? 'BLOCKED'
          : hasSupabaseDbUrl
            ? 'NOT VERIFIED'
            : 'NOT CONFIGURED',
      detailVi: pgConnected && editorialSchemaMigrated && dbTxVerified
        ? 'Đã sẵn sàng lưu bản nháp, QC, xuất bản và gỡ bài trực tiếp trên PostgreSQL.'
        : 'Chặn ghi ephemeral trên Vercel khi chưa đủ PG + migration 004.',
      envNames: ['SUPABASE_DB_URL', 'ROAR_PRIMARY_DB'],
    },
    {
      key: 'media_delivery',
      labelVi: 'Phân phối ảnh bìa & thu hồi khi gỡ bài',
      labelEn: 'Media Delivery & Unpublish Revocation',
      state: storageVerified && editorialMediaTableReady
        ? 'VERIFIED'
        : storageConfigured && editorialSchemaMigrated
          ? 'NOT VERIFIED'
          : 'NOT CONFIGURED',
      detailVi: storageVerified && editorialMediaTableReady
        ? 'Route /api/journal/media/:key chỉ stream ảnh bài đã xuất bản (Cache 300s) và chặn ảnh nháp.'
        : 'Yêu cầu bucket private + bảng roar_editorial_media (migration 004).',
      envNames: ['SUPABASE_STORAGE_BUCKET', 'SUPABASE_DB_URL'],
    },
    {
      key: 'backup_restore',
      labelVi: 'Sao lưu & diễn tập khôi phục CSDL',
      labelEn: 'Database Backup & Restore Drill',
      state: backupVerified ? 'VERIFIED' : 'NOT VERIFIED',
      detailVi: backupVerified
        ? 'Đã xác nhận diễn tập sao lưu & khôi phục.'
        : 'Chưa xác nhận diễn tập khôi phục dữ liệu (ROAR_BACKUP_RESTORE_VERIFIED=false).',
      envNames: ['ROAR_BACKUP_RESTORE_VERIFIED'],
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    environment: String(env.VERCEL_ENV || env.NODE_ENV || 'development'),
    domain: 'https://roarcoffee.vn',
    featureFlags: flags,
    commercialTransactionsAllowed: realPaymentAllowed,
    realPaymentAllowed,
    offlineCommercialAllowed,
    offlineBlockingReasons,
    realEmailSendingAllowed: flags.EMAIL_ENABLED && emailOutboundConfigured,
    inboundEmailAllowed: flags.EMAIL_INBOUND_ENABLED && emailInboundConfigured,
    productionReady: realPaymentAllowed,
    productionActivationLocked: !realPaymentAllowed,
    blockingReasons,
    verificationChecks,
    editorialReadiness,
    services,
    gates,
    passedGateCount,
    totalGateCount: gates.length,
    requiredGatePassedCount,
    requiredGateTotalCount: requiredGates.length,
  };
}
