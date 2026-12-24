/**
 * ROAR DOS 4.0 — Inbound/Outbound Email Security Sanitizer
 *
 * Defends against:
 * - Stored XSS via `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, `<svg>` scripts
 * - Inline event handlers (`onload=`, `onerror=`, `onclick=`, ...)
 * - Unsafe URI schemes (`javascript:`, `vbscript:`, `data:text/html`)
 * - Tracking pixels & untrusted remote images (blocked by default)
 * - Dangerous executable/macro attachments (`.exe`, `.js`, `.bat`, `.ps1`, `.sh`, `.html`, `.svg`, ...)
 */

const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.com',
  '.scr',
  '.pif',
  '.js',
  '.mjs',
  '.cjs',
  '.vbs',
  '.vbe',
  '.ps1',
  '.sh',
  '.jar',
  '.dll',
  '.iso',
  '.html',
  '.htm',
  '.svg',
  '.php',
  '.py',
]);

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.ms-excel',
  'application/zip',
]);

export const MAX_EMAIL_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export function sanitizeEmailHtml(
  rawHtml: string,
  opts: { allowRemoteImages?: boolean } = {}
): { html: string; blockedRemoteImages: number } {
  let html = String(rawHtml || '');
  // Drop dangerous container elements and their contents
  html = html.replace(/<(script|style|iframe|object|embed|applet|form|noscript|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '');
  // Drop self-closing dangerous tags
  html = html.replace(/<(script|iframe|object|embed|applet|link|meta|base|input|button|select|textarea)\b[^>]*\/?>/gi, '');
  // Strip inline event handlers (on*)
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize unsafe URI schemes in href/src/action
  html = html.replace(
    /\s+(href|src|action|xlink:href)\s*=\s*(["']?)\s*(?:javascript|vbscript|data):[^"'\s>]*\2/gi,
    ' $1="#"'
  );
  // Strip inline style expressions (expression(), url(javascript:...))
  html = html.replace(/\s+style\s*=\s*(?:"[^"]*(?:expression|javascript:|vbscript:|url\s*\()[^"]*"|'[^']*(?:expression|javascript:|vbscript:|url\s*\()[^']*')/gi, '');

  let blockedRemoteImages = 0;
  if (!opts.allowRemoteImages) {
    html = html.replace(/<img\b[^>]*>/gi, (tag) => {
      if (/\bsrc\s*=\s*["']?https?:\/\//i.test(tag)) {
        blockedRemoteImages += 1;
        return '<span data-roar-blocked-image="true">[Hình ảnh ngoài đã bị chặn để bảo mật]</span>';
      }
      return tag;
    });
  }

  return { html: html.trim(), blockedRemoteImages };
}

export function validateEmailAttachment(att: {
  filename: string;
  contentType: string;
  sizeBytes: number;
}): {
  allowed: boolean;
  securityStatus: 'allowed' | 'blocked_extension' | 'blocked_mime' | 'oversized';
  reason?: string;
} {
  const cleanName = String(att.filename || '').trim().toLowerCase();
  const dotIdx = cleanName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? cleanName.slice(dotIdx) : '';

  if (ext && BLOCKED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return {
      allowed: false,
      securityStatus: 'blocked_extension',
      reason: `Blocked unsafe attachment extension: ${ext}`,
    };
  }
  if (!Number.isFinite(att.sizeBytes) || att.sizeBytes < 0 || att.sizeBytes > MAX_EMAIL_ATTACHMENT_BYTES) {
    return {
      allowed: false,
      securityStatus: 'oversized',
      reason: `Attachment exceeds ${Math.round(MAX_EMAIL_ATTACHMENT_BYTES / (1024 * 1024))} MB limit.`,
    };
  }
  const mime = String(att.contentType || '').split(';')[0].trim().toLowerCase();
  if (mime && !ALLOWED_ATTACHMENT_MIMES.has(mime)) {
    return {
      allowed: false,
      securityStatus: 'blocked_mime',
      reason: `Disallowed attachment MIME type: ${mime}`,
    };
  }
  return { allowed: true, securityStatus: 'allowed' };
}

export function detectAutoReplyLoop(headers: Record<string, string | undefined>): boolean {
  const autoSubmitted = String(headers['auto-submitted'] || headers['Auto-Submitted'] || '').toLowerCase();
  const precedence = String(headers.precedence || headers.Precedence || '').toLowerCase();
  if (autoSubmitted && autoSubmitted !== 'no') return true;
  if (precedence === 'bulk' || precedence === 'auto_reply' || precedence === 'junk') return true;
  return false;
}
