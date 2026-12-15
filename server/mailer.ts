interface TransactionalEmailPayload {
  to: string | string[];
  bcc?: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}

export const DEFAULT_ADMIN_SYNC_EMAILS = ['roarcoffee.vn@gmail.com', 'taminhnghia.com@gmail.com'];

export function resolveAdminSyncEmails(...extraRaw: Array<string | undefined>): string[] {
  const extra = extraRaw
    .filter(Boolean)
    .join(',')
    .split(/[;,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  return Array.from(new Set([...DEFAULT_ADMIN_SYNC_EMAILS, ...extra]));
}

function escapeEmailHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendTransactionalEmail(
  payload: TransactionalEmailPayload
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  const from = process.env.EMAIL_FROM?.trim() || 'ROAR COFFEE <orders@roarcoffee.vn>';
  const toList = Array.isArray(payload.to) ? payload.to : [payload.to];
  const validTo = toList.map((e) => e.trim()).filter((e) => e.includes('@'));
  if (validTo.length === 0) {
    return { sent: false, skipped: true };
  }

  const bccList = payload.bcc
    ? (Array.isArray(payload.bcc) ? payload.bcc : [payload.bcc])
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@') && !validTo.map((v) => v.toLowerCase()).includes(e))
    : [];

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: validTo,
        ...(bccList.length > 0 ? { bcc: bccList } : {}),
        subject: payload.subject,
        html: payload.html,
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
      }),
    });

    if (!response.ok) {
      const msg = await response.text().catch(() => '');
      return { sent: false, error: msg || `HTTP ${response.status}` };
    }
    return { sent: true };
  } catch (err: any) {
    return { sent: false, error: err?.message || 'Mailer request failed' };
  }
}

export interface EmailGiftVoucherDispatch {
  voucher_code: string;
  recipient_name?: string;
  recipient_contact?: string;
  face_value_vnd?: number;
  expires_at?: string;
  gift_message?: string;
  status?: string;
}

function buildGiftVoucherCardsHtml(dispatches?: EmailGiftVoucherDispatch[]): string {
  const active = Array.isArray(dispatches)
    ? dispatches.filter((d) => d && d.voucher_code && !String(d.voucher_code).includes('••••') && d.status !== 'pending_payment')
    : [];
  if (active.length === 0) return '';
  const cards = active
    .map((d) => {
      const valueText = `${Number(d.face_value_vnd || 0).toLocaleString('vi-VN')} ₫`;
      const expiry = d.expires_at ? String(d.expires_at).slice(0, 10) : '365 ngày';
      return `
        <div style="background:#0F1B15;color:#F8F5EF;border:1px solid #C6A667;border-radius:10px;padding:14px 16px;margin:10px 0;">
          <div style="font-size:11px;color:#C6A667;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;">ROAR COFFEE® E-VOUCHER ĐIỆN TỬ</div>
          <div style="font-size:18px;font-weight:800;font-family:monospace;letter-spacing:0.08em;color:#F3D79B;margin:8px 0;padding:8px 12px;background:rgba(255,255,255,0.08);border-radius:6px;display:inline-block;">
            ${escapeEmailHtml(d.voucher_code)}
          </div>
          <div style="font-size:12.5px;color:#F1EFEA;margin-top:4px;">
            <strong>Mệnh giá:</strong> ${escapeEmailHtml(valueText)} &nbsp;·&nbsp; <strong>HSD đến:</strong> ${escapeEmailHtml(expiry)}
          </div>
          ${d.recipient_name ? `<div style="font-size:12px;color:#D6D2C9;margin-top:2px;"><strong>Người nhận:</strong> ${escapeEmailHtml(d.recipient_name)}${d.recipient_contact ? ` (${escapeEmailHtml(d.recipient_contact)})` : ''}</div>` : ''}
          ${d.gift_message ? `<div style="font-size:12px;font-style:italic;color:#F3D79B;margin-top:6px;">“${escapeEmailHtml(d.gift_message)}”</div>` : ''}
        </div>
      `;
    })
    .join('');

  return `
    <div style="margin:16px 0;">
      <div style="font-size:13px;font-weight:700;color:#003D25;margin-bottom:6px;">Mã E-Voucher Điện Tử Đã Kích Hoạt (${active.length}):</div>
      ${cards}
      <div style="font-size:12px;color:#555;margin-top:6px;">Nhập trực tiếp mã trên tại bước Giỏ hàng / Thanh toán trên website ROAR COFFEE® để sử dụng ngay.</div>
    </div>
  `;
}

export function dispatchOrderConfirmationEmail(opts: {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  totalVnd: number;
  paymentMethod: string;
  memberCode?: string;
  giftDispatches?: EmailGiftVoucherDispatch[];
  invoiceInfo?: {
    required?: boolean;
    companyName?: string;
    taxId?: string;
    companyAddress?: string;
    invoiceEmail?: string;
  };
}): void {
  if (!process.env.RESEND_API_KEY?.trim()) return;
  if (!opts.customerEmail || !opts.customerEmail.includes('@')) return;

  const formattedTotal = `${Number(opts.totalVnd || 0).toLocaleString('vi-VN')} ₫`;
  const voucherBlock = buildGiftVoucherCardsHtml(opts.giftDispatches);
  const vatBlock = opts.invoiceInfo?.required
    ? `
      <div style="background:#FFFBF2;border:1px solid #C6A667;border-radius:8px;padding:12px 14px;margin:12px 0;font-size:12.5px;">
        <div style="font-weight:700;color:#003D25;margin-bottom:4px;">Yêu cầu Xuất Hóa Đơn VAT Công Ty</div>
        <div><strong>Đơn vị:</strong> ${escapeEmailHtml(opts.invoiceInfo.companyName || '')}</div>
        <div><strong>Mã số thuế (MST):</strong> ${escapeEmailHtml(opts.invoiceInfo.taxId || '')}</div>
        <div><strong>Địa chỉ GPKD:</strong> ${escapeEmailHtml(opts.invoiceInfo.companyAddress || '')}</div>
        <div><strong>Email nhận hóa đơn:</strong> ${escapeEmailHtml(opts.invoiceInfo.invoiceEmail || opts.customerEmail)}</div>
      </div>
    `
    : '';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e5e0d5;border-radius:10px;overflow:hidden;color:#202020;">
      <div style="background:#003D25;color:#F8F5EF;padding:20px 24px;">
        <div style="font-size:18px;font-weight:800;letter-spacing:0.06em;">ROAR COFFEE®</div>
        <div style="font-size:11px;color:#C6A667;letter-spacing:0.14em;margin-top:2px;">KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG</div>
      </div>
      <div style="padding:24px;line-height:1.6;font-size:14px;">
        <p>Xin chào <strong>${escapeEmailHtml(opts.customerName)}</strong>,</p>
        <p>${voucherBlock ? 'ROAR COFFEE® đã hoàn tất đơn hàng và kích hoạt mã E-Voucher điện tử của bạn:' : 'ROAR COFFEE® đã tiếp nhận đơn hàng của bạn:'}</p>
        <div style="background:#F8F5EF;border-radius:8px;padding:14px 16px;margin:14px 0;font-size:13px;">
          <div><strong>Mã đơn hàng:</strong> ${escapeEmailHtml(opts.orderNumber)}</div>
          <div><strong>Tổng thanh toán:</strong> ${escapeEmailHtml(formattedTotal)}</div>
          <div><strong>Phương thức:</strong> ${escapeEmailHtml(opts.paymentMethod.toUpperCase())}</div>
          ${opts.memberCode ? `<div><strong>Mã thành viên ROAR:</strong> ${escapeEmailHtml(opts.memberCode)}</div>` : ''}
        </div>
        ${voucherBlock}
        ${vatBlock}
        <p style="font-size:12.5px;color:#555;">Bạn có thể xem lại mã E-Voucher bất cứ lúc nào trong mục <em>Tài khoản → Ví Voucher</em> hoặc <em>Tra cứu đơn hàng</em> trên website ROAR COFFEE®.</p>
      </div>
    </div>
  `;

  const adminSyncEmails = resolveAdminSyncEmails(
    process.env.ADMIN_NOTIFY_EMAIL,
    process.env.B2B_NOTIFY_EMAIL
  );

  void sendTransactionalEmail({
    to: opts.customerEmail,
    bcc: adminSyncEmails,
    subject: voucherBlock
      ? `[ROAR COFFEE®] Mã E-Voucher điện tử cho đơn ${opts.orderNumber}`
      : `[ROAR COFFEE®] Xác nhận đơn hàng ${opts.orderNumber}`,
    html,
  }).catch(() => {});
}

export function dispatchGiftVoucherCodesEmail(opts: {
  orderNumber: string;
  senderName: string;
  buyerEmail?: string;
  skipBuyerEmail?: boolean;
  dispatches: EmailGiftVoucherDispatch[];
}): void {
  if (!process.env.RESEND_API_KEY?.trim()) return;
  const active = (opts.dispatches || []).filter(
    (d) => d && d.voucher_code && !String(d.voucher_code).includes('••••') && d.status !== 'pending_payment'
  );
  if (active.length === 0) return;

  const buyerEmailClean = String(opts.buyerEmail || '').trim().toLowerCase();
  const sentEmails = new Set<string>();

  for (const d of active) {
    const recEmail = String(d.recipient_contact || '').trim().toLowerCase();
    if (!recEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recEmail)) continue;
    if (recEmail === buyerEmailClean) continue; // buyer gets full summary email
    sentEmails.add(recEmail);
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e5e0d5;border-radius:10px;overflow:hidden;color:#202020;">
        <div style="background:#003D25;color:#F8F5EF;padding:20px 24px;">
          <div style="font-size:18px;font-weight:800;letter-spacing:0.06em;">ROAR COFFEE® GIFT E-VOUCHER</div>
          <div style="font-size:11px;color:#C6A667;letter-spacing:0.14em;margin-top:2px;">QUÀ TẶNG CÀ PHÊ RANG MỘC CAO NGUYÊN</div>
        </div>
        <div style="padding:24px;line-height:1.6;font-size:14px;">
          <p>Xin chào <strong>${escapeEmailHtml(d.recipient_name || 'Bạn')}</strong>,</p>
          <p><strong>${escapeEmailHtml(opts.senderName)}</strong> vừa gửi tặng bạn một Phiếu Quà Tặng Điện Tử ROAR COFFEE®!</p>
          ${buildGiftVoucherCardsHtml([d])}
        </div>
      </div>
    `;
    void sendTransactionalEmail({
      to: recEmail,
      subject: `[ROAR COFFEE®] ${opts.senderName} gửi tặng bạn E-Voucher trị giá ${Number(d.face_value_vnd || 0).toLocaleString('vi-VN')}₫`,
      html,
    }).catch(() => {});
  }

  if (!opts.skipBuyerEmail && buyerEmailClean && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmailClean) && !sentEmails.has(buyerEmailClean)) {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e5e0d5;border-radius:10px;overflow:hidden;color:#202020;">
        <div style="background:#003D25;color:#F8F5EF;padding:20px 24px;">
          <div style="font-size:18px;font-weight:800;letter-spacing:0.06em;">ROAR COFFEE®</div>
          <div style="font-size:11px;color:#C6A667;letter-spacing:0.14em;margin-top:2px;">MÃ E-VOUCHER ĐÃ ĐƯỢC KÍCH HOẠT</div>
        </div>
        <div style="padding:24px;line-height:1.6;font-size:14px;">
          <p>Xin chào <strong>${escapeEmailHtml(opts.senderName)}</strong>,</p>
          <p>Đơn hàng <strong>${escapeEmailHtml(opts.orderNumber)}</strong> đã được xác nhận thanh toán. Dưới đây là mã E-Voucher điện tử của bạn:</p>
          ${buildGiftVoucherCardsHtml(active)}
        </div>
      </div>
    `;
    void sendTransactionalEmail({
      to: buyerEmailClean,
      subject: `[ROAR COFFEE®] Đã kích hoạt mã E-Voucher cho đơn ${opts.orderNumber}`,
      html,
    }).catch(() => {});
  }
}

export function dispatchB2BInquiryEmail(opts: {
  inquiryId: number;
  inquiryType: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  productSku?: string;
  estimatedVolume?: string;
  message: string;
}): void {
  if (!process.env.RESEND_API_KEY?.trim()) return;
  const adminRecipients = resolveAdminSyncEmails(
    process.env.B2B_NOTIFY_EMAIL,
    process.env.ADMIN_NOTIFY_EMAIL
  );
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e5e0d5;border-radius:10px;padding:20px;color:#202020;font-size:13.5px;line-height:1.55;">
      <h2 style="margin-top:0;color:#00552B;">ROAR COFFEE® — Yêu cầu B2B / Liên hệ mới (#${opts.inquiryId})</h2>
      <p><strong>Phân loại:</strong> ${escapeEmailHtml(opts.inquiryType)}</p>
      <p><strong>Công ty / Tổ chức:</strong> ${escapeEmailHtml(opts.companyName || '—')}</p>
      <p><strong>Người liên hệ:</strong> ${escapeEmailHtml(opts.contactName)} (${escapeEmailHtml(opts.email)} · ${escapeEmailHtml(opts.phone)})</p>
      ${opts.productSku ? `<p><strong>Mã SKU quan tâm:</strong> ${escapeEmailHtml(opts.productSku)}</p>` : ''}
      ${opts.estimatedVolume ? `<p><strong>Sản lượng dự kiến:</strong> ${escapeEmailHtml(opts.estimatedVolume)}</p>` : ''}
      <div style="background:#F8F5EF;padding:12px;border-radius:6px;margin-top:10px;white-space:pre-line;">${escapeEmailHtml(opts.message)}</div>
    </div>
  `;

  void sendTransactionalEmail({
    to: adminRecipients,
    replyTo: opts.email,
    subject: `[ROAR B2B #${opts.inquiryId}] ${opts.inquiryType} — ${opts.companyName || opts.contactName}`,
    html,
  }).catch(() => {});
}
