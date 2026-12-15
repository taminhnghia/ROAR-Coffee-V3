/**
 * Safely parses JSON from an API response without throwing on HTML/text error
 * pages (e.g., proxy 502/504 or auth/route errors), returning clear Vietnamese
 * messages with exact HTTP status context.
 */
export async function safeReadApiJson<
  T extends Record<string, unknown> = Record<string, unknown>,
>(res: Response): Promise<{ data: T | null; errorText: string | null }> {
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();

  if (
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[')
  ) {
    try {
      const parsed = JSON.parse(trimmed) as T;
      if (!res.ok) {
        const msg =
          typeof parsed === 'object' && parsed && typeof parsed.error === 'string'
            ? parsed.error
            : `Máy chủ ERP trả về mã lỗi ${res.status}.`;
        return { data: parsed, errorText: msg };
      }
      return { data: parsed, errorText: null };
    } catch {
      // Fall through to status-based error messaging below
    }
  }

  if (res.status === 401) {
    return {
      data: null,
      errorText: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.',
    };
  }
  if (res.status === 403) {
    return {
      data: null,
      errorText: 'Tài khoản hiện tại không đủ quyền thực hiện thao tác này.',
    };
  }
  if (res.status === 404) {
    return {
      data: null,
      errorText: 'Không tìm thấy dịch vụ ERP trên máy chủ (404). Vui lòng tải lại trang.',
    };
  }
  if (res.status >= 500) {
    return {
      data: null,
      errorText: `Máy chủ ERP tạm thời gián đoạn (${res.status}). Vui lòng thử lại sau vài giây.`,
    };
  }
  return {
    data: null,
    errorText: `Phản hồi máy chủ ERP không hợp lệ (HTTP ${res.status}).`,
  };
}
