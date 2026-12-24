/**
 * ROAR DOS 4.0 — Bilingual Email Template Master (EM001–EM020)
 *
 * Uses ROAR_BRAND_MASTER as the single source of truth for official brand identity & taglines.
 * Notes:
 * - EM002 (Email Verification) & EM003 (Password Recovery) are handled natively by Firebase Auth.
 * - Promotional/marketing templates require explicit `marketing_consent`.
 * - All dynamic variables are HTML-escaped prior to rendering.
 */

import { ROAR_BRAND_MASTER } from './roarBrandMaster.ts';

export type EmailLanguage = 'vi' | 'en';

export interface EmailTemplateDef {
  code: string;
  nameVi: string;
  nameEn: string;
  category: 'auth' | 'order' | 'payment' | 'b2b' | 'loyalty' | 'procurement' | 'ops' | 'security';
  handledBy: 'resend' | 'firebase_auth';
  requiresMarketingConsent: boolean;
  subjectVi: string;
  subjectEn: string;
  bodyVi: string;
  bodyEn: string;
  variables: readonly string[];
}

export const ROAR_EMAIL_TEMPLATES: readonly EmailTemplateDef[] = [
  {
    code: 'EM001',
    nameVi: 'Chào mừng thành viên',
    nameEn: 'Welcome Email',
    category: 'auth',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: 'Chào mừng {{customerName}} đến với ROAR Coffee',
    subjectEn: 'Welcome to ROAR Coffee, {{customerName}}',
    bodyVi: 'Cảm ơn bạn đã đồng hành cùng ROAR Coffee. Mã thành viên của bạn: {{memberCode}}.',
    bodyEn: 'Thank you for joining ROAR Coffee. Your member code is {{memberCode}}.',
    variables: ['customerName', 'memberCode'],
  },
  {
    code: 'EM002',
    nameVi: 'Xác minh Email (Firebase Auth)',
    nameEn: 'Email Verification (Firebase Auth)',
    category: 'auth',
    handledBy: 'firebase_auth',
    requiresMarketingConsent: false,
    subjectVi: 'Xác minh địa chỉ email ROAR Coffee',
    subjectEn: 'Verify your ROAR Coffee email',
    bodyVi: 'Luồng xác minh email được thực hiện trực tiếp bởi Firebase Auth để đảm bảo bảo mật xác thực.',
    bodyEn: 'Email verification is sent natively by Firebase Auth to keep authentication intact.',
    variables: ['customerName'],
  },
  {
    code: 'EM003',
    nameVi: 'Khôi phục mật khẩu (Firebase Auth)',
    nameEn: 'Password Recovery (Firebase Auth)',
    category: 'auth',
    handledBy: 'firebase_auth',
    requiresMarketingConsent: false,
    subjectVi: 'Khôi phục mật khẩu tài khoản ROAR Coffee',
    subjectEn: 'Reset your ROAR Coffee password',
    bodyVi: 'Liên kết đặt lại mật khẩu được gửi trực tiếp bởi Firebase Auth.',
    bodyEn: 'Password recovery links are delivered natively by Firebase Auth.',
    variables: ['customerName'],
  },
  {
    code: 'EM004',
    nameVi: 'Xác nhận đơn hàng',
    nameEn: 'Order Confirmation',
    category: 'order',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Xác nhận đơn hàng {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Order Confirmation {{orderNumber}}',
    bodyVi: 'ROAR Coffee đã tiếp nhận đơn {{orderNumber}} tổng giá trị {{amount}} ({{paymentMethod}}).',
    bodyEn: 'ROAR Coffee has received order {{orderNumber}} totaling {{amount}} ({{paymentMethod}}).',
    variables: ['customerName', 'orderNumber', 'amount', 'paymentMethod'],
  },
  {
    code: 'EM005',
    nameVi: 'Hướng dẫn thanh toán VietQR / payOS',
    nameEn: 'Payment Instructions (VietQR / payOS)',
    category: 'payment',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Hướng dẫn thanh toán đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Payment Instructions for {{orderNumber}}',
    bodyVi: 'Vui lòng hoàn tất thanh toán {{amount}} cho đơn {{orderNumber}} trước {{expiresAt}}.',
    bodyEn: 'Please complete payment of {{amount}} for order {{orderNumber}} before {{expiresAt}}.',
    variables: ['customerName', 'orderNumber', 'amount', 'expiresAt', 'checkoutUrl'],
  },
  {
    code: 'EM006',
    nameVi: 'Thanh toán thành công',
    nameEn: 'Payment Success',
    category: 'payment',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Đã nhận thanh toán đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Payment Received for {{orderNumber}}',
    bodyVi: 'Chúng tôi đã nhận được {{amount}} cho đơn {{orderNumber}}. Mã đối chiếu: {{referenceCode}}.',
    bodyEn: 'We received {{amount}} for order {{orderNumber}}. Reference: {{referenceCode}}.',
    variables: ['customerName', 'orderNumber', 'amount', 'referenceCode'],
  },
  {
    code: 'EM007',
    nameVi: 'Nhắc thanh toán sắp hết hạn',
    nameEn: 'Payment Reminder',
    category: 'payment',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Nhắc thanh toán đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Payment Reminder for {{orderNumber}}',
    bodyVi: 'Đơn {{orderNumber}} trị giá {{amount}} đang chờ thanh toán.',
    bodyEn: 'Order {{orderNumber}} ({{amount}}) is awaiting payment.',
    variables: ['customerName', 'orderNumber', 'amount', 'expiresAt'],
  },
  {
    code: 'EM008',
    nameVi: 'Đơn hàng đang chuẩn bị / rang xay',
    nameEn: 'Order Processing',
    category: 'order',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Đơn {{orderNumber}} đang được chuẩn bị',
    subjectEn: '[ROAR Coffee] Order {{orderNumber}} is being prepared',
    bodyVi: 'Xưởng rang ROAR đang đóng gói đơn {{orderNumber}}.',
    bodyEn: 'Our roastery is preparing and packing order {{orderNumber}}.',
    variables: ['customerName', 'orderNumber'],
  },
  {
    code: 'EM009',
    nameVi: 'Đơn hàng đã bàn giao vận chuyển',
    nameEn: 'Order Shipped',
    category: 'order',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Đơn {{orderNumber}} đang giao hàng',
    subjectEn: '[ROAR Coffee] Order {{orderNumber}} has shipped',
    bodyVi: 'Mã vận đơn: {{trackingCode}} ({{carrier}}).',
    bodyEn: 'Tracking code: {{trackingCode}} ({{carrier}}).',
    variables: ['customerName', 'orderNumber', 'trackingCode', 'carrier'],
  },
  {
    code: 'EM010',
    nameVi: 'Giao hàng thành công',
    nameEn: 'Order Delivered',
    category: 'order',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Giao thành công đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Order {{orderNumber}} delivered',
    bodyVi: 'Đơn {{orderNumber}} đã được giao thành công. Chúc bạn thưởng thức trọn vị ROAR.',
    bodyEn: 'Order {{orderNumber}} has been delivered. Enjoy your ROAR Coffee.',
    variables: ['customerName', 'orderNumber'],
  },
  {
    code: 'EM011',
    nameVi: 'Thông báo hủy đơn hàng',
    nameEn: 'Order Cancellation',
    category: 'order',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Đã hủy đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Order {{orderNumber}} cancelled',
    bodyVi: 'Đơn {{orderNumber}} đã được hủy. Lý do: {{reason}}.',
    bodyEn: 'Order {{orderNumber}} has been cancelled. Reason: {{reason}}.',
    variables: ['customerName', 'orderNumber', 'reason'],
  },
  {
    code: 'EM012',
    nameVi: 'Thông báo xử lý hoàn tiền',
    nameEn: 'Refund Update',
    category: 'payment',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Coffee] Cập nhật hoàn tiền đơn {{orderNumber}}',
    subjectEn: '[ROAR Coffee] Refund Update for {{orderNumber}}',
    bodyVi: 'Yêu cầu hoàn tiền {{amount}} cho đơn {{orderNumber}} hiện ở trạng thái: {{status}}.',
    bodyEn: 'Your refund request of {{amount}} for order {{orderNumber}} is now: {{status}}.',
    variables: ['customerName', 'orderNumber', 'amount', 'status'],
  },
  {
    code: 'EM013',
    nameVi: 'Báo giá B2B / OEM',
    nameEn: 'B2B Quotation',
    category: 'b2b',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR B2B] Báo giá {{quoteNumber}} — {{companyName}}',
    subjectEn: '[ROAR B2B] Quotation {{quoteNumber}} — {{companyName}}',
    bodyVi: 'ROAR Coffee gửi báo giá {{quoteNumber}} hiệu lực đến {{validUntil}}. Tổng dự kiến: {{amount}}.',
    bodyEn: 'Please find quotation {{quoteNumber}} valid until {{validUntil}}. Estimated total: {{amount}}.',
    variables: ['customerName', 'companyName', 'quoteNumber', 'validUntil', 'amount'],
  },
  {
    code: 'EM014',
    nameVi: 'Xác nhận tiếp nhận yêu cầu B2B',
    nameEn: 'B2B Inquiry Received',
    category: 'b2b',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR B2B] Tiếp nhận yêu cầu từ {{companyName}}',
    subjectEn: '[ROAR B2B] Inquiry received from {{companyName}}',
    bodyVi: 'Đội ngũ B2B của ROAR Coffee đã ghi nhận yêu cầu {{inquiryId}} và sẽ phản hồi trong giờ làm việc.',
    bodyEn: 'Our B2B team received inquiry {{inquiryId}} and will respond during business hours.',
    variables: ['customerName', 'companyName', 'inquiryId'],
  },
  {
    code: 'EM015',
    nameVi: 'Cập nhật điểm thưởng Loyalty',
    nameEn: 'Loyalty Points Update',
    category: 'loyalty',
    handledBy: 'resend',
    requiresMarketingConsent: true,
    subjectVi: '[ROAR Club] Cập nhật điểm thưởng của bạn',
    subjectEn: '[ROAR Club] Your loyalty points update',
    bodyVi: 'Biến động điểm: {{pointsDelta}}. Số dư hiện tại: {{pointsBalance}} điểm.',
    bodyEn: 'Points change: {{pointsDelta}}. Current balance: {{pointsBalance}} points.',
    variables: ['customerName', 'pointsDelta', 'pointsBalance'],
  },
  {
    code: 'EM016',
    nameVi: 'Nhắc công nợ đến hạn (B2B)',
    nameEn: 'Receivable Reminder (B2B)',
    category: 'payment',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Kế toán] Nhắc công nợ {{invoiceNumber}} — {{companyName}}',
    subjectEn: '[ROAR Finance] Receivable reminder {{invoiceNumber}} — {{companyName}}',
    bodyVi: 'Công nợ {{amount}} đến hạn ngày {{dueDate}}. Vui lòng đối chiếu và thanh toán.',
    bodyEn: 'Outstanding balance {{amount}} is due on {{dueDate}}. Please reconcile and settle.',
    variables: ['companyName', 'invoiceNumber', 'amount', 'dueDate'],
  },
  {
    code: 'EM017',
    nameVi: 'Đơn đặt mua nguyên liệu (PO)',
    nameEn: 'Purchase Order (PO)',
    category: 'procurement',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Thu mua] Đơn đặt hàng {{poNumber}}',
    subjectEn: '[ROAR Procurement] Purchase Order {{poNumber}}',
    bodyVi: 'ROAR Coffee gửi đơn đặt hàng {{poNumber}} tổng giá trị {{amount}} đến {{supplierName}}.',
    bodyEn: 'ROAR Coffee issues purchase order {{poNumber}} totaling {{amount}} to {{supplierName}}.',
    variables: ['supplierName', 'poNumber', 'amount', 'expectedDate'],
  },
  {
    code: 'EM018',
    nameVi: 'Cảnh báo tồn kho thấp / cận hạn',
    nameEn: 'Inventory Alert',
    category: 'ops',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR WMS] Cảnh báo tồn kho SKU {{sku}}',
    subjectEn: '[ROAR WMS] Low stock alert for SKU {{sku}}',
    bodyVi: 'SKU {{sku}} tại kho {{warehouseId}} còn {{quantity}} đơn vị (ngưỡng tối thiểu {{threshold}}).',
    bodyEn: 'SKU {{sku}} in warehouse {{warehouseId}} has {{quantity}} left (minimum threshold {{threshold}}).',
    variables: ['sku', 'warehouseId', 'quantity', 'threshold'],
  },
  {
    code: 'EM019',
    nameVi: 'Báo cáo vận hành định kỳ',
    nameEn: 'Business Operations Report',
    category: 'ops',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR ERP] Báo cáo kinh doanh {{periodLabel}}',
    subjectEn: '[ROAR ERP] Business Report {{periodLabel}}',
    bodyVi: 'Doanh thu ghi nhận: {{revenue}} | Tiền thực thu: {{cashReceived}} | Công nợ: {{receivable}}.',
    bodyEn: 'Recognized revenue: {{revenue}} | Cash received: {{cashReceived}} | Receivable: {{receivable}}.',
    variables: ['periodLabel', 'revenue', 'cashReceived', 'receivable'],
  },
  {
    code: 'EM020',
    nameVi: 'Cảnh báo bảo mật hệ thống',
    nameEn: 'Security Alert',
    category: 'security',
    handledBy: 'resend',
    requiresMarketingConsent: false,
    subjectVi: '[ROAR Security] Cảnh báo bảo mật: {{eventTitle}}',
    subjectEn: '[ROAR Security] Alert: {{eventTitle}}',
    bodyVi: 'Phát hiện sự kiện bảo mật lúc {{timestamp}}: {{summary}}.',
    bodyEn: 'Security event detected at {{timestamp}}: {{summary}}.',
    variables: ['eventTitle', 'timestamp', 'summary'],
  },
];

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function interpolateText(tpl: string, vars: Record<string, string | number | undefined>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_m, key) => String(vars[key] ?? ''));
}

export function renderEmailTemplate(opts: {
  code: string;
  language?: EmailLanguage;
  variables?: Record<string, string | number | undefined>;
  marketingConsent?: boolean;
}): {
  ok: boolean;
  subject?: string;
  text?: string;
  html?: string;
  template?: EmailTemplateDef;
  error?: string;
} {
  const tpl = ROAR_EMAIL_TEMPLATES.find((t) => t.code === opts.code);
  if (!tpl) return { ok: false, error: `Unknown template code: ${opts.code}` };
  if (tpl.requiresMarketingConsent && opts.marketingConsent !== true) {
    return {
      ok: false,
      error: `Template ${tpl.code} requires explicit marketing consent before sending.`,
    };
  }
  const lang: EmailLanguage = opts.language === 'en' ? 'en' : 'vi';
  const vars = opts.variables ?? {};
  const subject = interpolateText(lang === 'en' ? tpl.subjectEn : tpl.subjectVi, vars);
  const bodyPlain = interpolateText(lang === 'en' ? tpl.bodyEn : tpl.bodyVi, vars);
  const tagline = lang === 'en' ? ROAR_BRAND_MASTER.taglineEn : ROAR_BRAND_MASTER.taglineVi;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e0d5;border-radius:10px;overflow:hidden;color:#1f2937;background:#ffffff;">
      <div style="background:#003D25;color:#F8F5EF;padding:20px 24px;">
        <div style="font-size:18px;font-weight:800;letter-spacing:0.06em;">${escapeHtml(ROAR_BRAND_MASTER.brandName)}</div>
        <div style="font-size:11px;color:#C6A667;letter-spacing:0.12em;margin-top:2px;">${escapeHtml(tagline)}</div>
      </div>
      <div style="padding:24px;line-height:1.6;font-size:14px;">
        <p style="margin:0 0 12px 0;">${escapeHtml(bodyPlain)}</p>
      </div>
      <div style="background:#F8F5EF;padding:12px 24px;font-size:11.5px;color:#4b5563;">
        ${escapeHtml(ROAR_BRAND_MASTER.brandName)} · ${escapeHtml(ROAR_BRAND_MASTER.website)} · ${escapeHtml(tpl.code)}
      </div>
    </div>
  `.trim();

  return { ok: true, subject, text: `${bodyPlain}\n\n${ROAR_BRAND_MASTER.brandName} — ${tagline}`, html, template: tpl };
}
