import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  CornerDownLeft,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

interface InboxLikeItem {
  id: number;
  sender_name: string;
  platform: string;
  message: string;
}

interface SocialFlowInboxShieldPanelProps {
  inboxItems: InboxLikeItem[];
  onInsertReply: (text: string) => void;
  showToast: (msg: string) => void;
}

interface ShieldAlertItem {
  category: 'phone_leak' | 'poaching' | 'crisis';
  label: string;
  action: string;
}

interface ObjectionScript {
  id: string;
  tag: string;
  objection: string;
  reply: string;
}

const OBJECTION_SCRIPTS: ObjectionScript[] = [
  {
    id: 'price-high',
    tag: 'Giá cả',
    objection: 'Sao cà phê bên em giá cao hơn mấy chỗ ngoài chợ / sàn?',
    reply:
      'Dạ em hiểu băn khoăn của anh/chị ạ! Hạt ROAR chọn trái chín tỷ lệ cao từ Cầu Đất & Đắk Lắk, 100% rang mộc không độn bắp đậu hay tẩm hương liệu nên 1kg pha được nhiều ly đậm vị thật hơn và không gây cồn ruột. Tính ra mỗi ly pha tại nhà chỉ tầm 4.500đ–6.000đ thôi ạ. Anh/chị có thể thử Gói Trải Nghiệm 99K trước để cảm nhận sự khác biệt rõ rệt nhé!',
  },
  {
    id: 'mixed-butter',
    tag: 'Gu uống',
    objection: 'Trước giờ anh/chị quen uống cà phê rang bơ đậm sánh, sợ rang mộc bị nhạt?',
    reply:
      'Dạ nhiều khách ROAR ban đầu cũng giống hệt anh/chị luôn ạ! Bên em có dòng Robusta Honey & Fine Robusta rang vừa-đậm giữ nguyên vị đắng thanh, hậu ngọt sâu và lớp crema dày, pha sữa đá cực kỳ bắt vị mà thơm tự nhiên, uống xong tỉnh táo nhẹ người chứ không bị khé cổ hay bám cặn. Em gợi ý anh/chị dùng thử dòng Đậm Gu Truyền Thống của ROAR nhé!',
  },
  {
    id: 'cafe-switch',
    tag: 'Chủ quán B2B',
    objection: 'Quán đang ổn định nguồn cũ, ngại đổi hạt sợ khách quen phàn nàn',
    reply:
      'Dạ rất đúng tâm lý chủ quán ạ — đổi đột ngột sẽ rủi ro. Vì vậy ROAR luôn gửi bộ mẫu thử pha máy/phin kèm công thức phối trộn (blend) giữ 90% nền gu khách cũ nhưng nâng mùi thơm và độ ổn định lên rõ rệt. Quán có thể test song song 1 tuần với khách ruột trước khi quyết định, xưởng hỗ trợ chỉnh profile rang riêng miễn phí ạ!',
  },
  {
    id: 'vat-credit',
    tag: 'Chứng từ B2B',
    objection: 'Bên quán / công ty cần xuất hóa đơn VAT và thanh toán định kỳ?',
    reply:
      'Dạ ROAR COFFEE® hỗ trợ đầy đủ hóa đơn VAT điện tử hợp lệ, hợp đồng cung ứng và giấy kiểm nghiệm ATVSTP/COA từng mẻ rang ạ. Với đối tác đặt định kỳ từ 20kg/tháng trở lên, bên em có chính sách chốt giá tốt và lịch giao định kỳ linh hoạt theo chu kỳ của quán/văn phòng ạ!',
  },
  {
    id: 'freshness',
    tag: 'Độ tươi',
    objection: 'Cà phê để lâu có mất mùi không, mẻ rang mới hay hàng tồn kho?',
    reply:
      'Dạ mỗi túi ROAR đều in rõ ngày rang & mã truy xuất mẻ rang ngay trên bao bì (có thể quét QR tại /trace). Xưởng rang mới theo từng tuần và đóng van 1 chiều giữ hương trọn vẹn, nên hàng đến tay anh/chị luôn nằm trong giai đoạn degas ngon nhất ạ!',
  },
  {
    id: 'supermarket',
    tag: 'So sánh',
    objection: 'Khác gì với cà phê đóng gói bán sẵn trong siêu thị?',
    reply:
      'Cà phê siêu thị thường phải nằm kho và trên kệ nhiều tháng trước khi tới tay người dùng nên phần lớn tinh dầu thơm đã bay mất. Còn ROAR rang mộc trực tiếp tại xưởng theo mẻ nhỏ hàng tuần và giao thẳng tới anh/chị — mở túi ra là cảm nhận ngay mùi thơm tươi của hạt mới rang ạ!',
  },
];

function analyzeCommentRisk(text: string): ShieldAlertItem[] {
  const alerts: ShieldAlertItem[] = [];
  const lower = text.toLowerCase();

  // Detect Vietnamese phone numbers (plain, spaced, dotted, hyphenated)
  const phonePattern = /(?:\+?84|0)[\s.-]*(?:3|5|7|8|9)(?:[\s.-]*\d){8}/g;
  if (phonePattern.test(text)) {
    alerts.push({
      category: 'phone_leak',
      label: 'Lộ số điện thoại khách hàng',
      action: 'Ẩn bình luận ngay để chống đối thủ quét SĐT cướp đơn, sau đó nhắn tin riêng xác nhận.',
    });
  }

  // Detect poaching / spam / external promo links
  const poachingKeywords = [
    'ib mình',
    'inbox em',
    'giá rẻ hơn',
    'xưởng mình',
    'shop mình',
    'liên hệ zalo',
    'tuyển ctv',
    'vay vốn',
    'sim số đẹp',
    'http://',
    'https://',
    't.me/',
    'bit.ly',
  ];
  if (poachingKeywords.some((kw) => lower.includes(kw))) {
    alerts.push({
      category: 'poaching',
      label: 'Nghi vấn Spam / Đối thủ câu khách',
      action: 'Ẩn hoặc xóa bình luận, chặn tài khoản spam nếu lặp lại trên bài chạy quảng cáo.',
    });
  }

  // Detect sensitive crisis / negative complaint
  const crisisKeywords = [
    'lừa đảo',
    'hàng giả',
    'kém chất lượng',
    'bóc phốt',
    'mốc',
    'hôi dầu',
    'tẩy chay',
    'phản ánh',
    'khiếu nại',
  ];
  if (crisisKeywords.some((kw) => lower.includes(kw))) {
    alerts.push({
      category: 'crisis',
      label: 'Cảnh báo khiếu nại nhạy cảm',
      action: 'Phản hồi cầu thị công khai trong <15 phút, mời khách cung cấp mã đơn để đổi mới 1–1 ngay.',
    });
  }

  return alerts;
}

export const SocialFlowInboxShieldPanel: React.FC<SocialFlowInboxShieldPanelProps> = ({
  inboxItems,
  onInsertReply,
  showToast,
}) => {
  const [scanInput, setScanInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const manualAlerts = useMemo(() => (scanInput.trim() ? analyzeCommentRisk(scanInput) : []), [scanInput]);

  const flaggedInboxItems = useMemo(() => {
    return inboxItems
      .map((item) => ({
        item,
        alerts: analyzeCommentRisk(item.message || ''),
      }))
      .filter((entry) => entry.alerts.length > 0);
  }, [inboxItems]);

  const filteredScripts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return OBJECTION_SCRIPTS;
    return OBJECTION_SCRIPTS.filter(
      (s) =>
        s.objection.toLowerCase().includes(q) ||
        s.reply.toLowerCase().includes(q) ||
        s.tag.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleCopy = (script: ObjectionScript) => {
    navigator.clipboard?.writeText(script.reply);
    setCopiedId(script.id);
    setTimeout(() => setCopiedId(null), 1600);
    showToast(`Đã sao chép kịch bản "${script.tag}"!`);
  };

  return (
    <div className="space-y-4">
      {/* 1. Comment Shield Scanner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Comment Shield · Chống Cướp Đơn & Spam
            </h3>
          </div>
          <span className="text-[11px] font-mono font-semibold text-slate-500 tabular-nums">
            {flaggedInboxItems.length} cảnh báo hộp thư
          </span>
        </div>

        {/* Live scan summary of inbox items */}
        {flaggedInboxItems.length > 0 ? (
          <div className="space-y-2">
            {flaggedInboxItems.slice(0, 3).map(({ item, alerts }) => (
              <div
                key={item.id}
                className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{item.sender_name}</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    {alerts.map((a) => a.label).join(' · ')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{item.message}</p>
                <div className="text-[11px] text-amber-800 dark:text-amber-200 font-medium">
                  Khuyến nghị: {alerts[0].action}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            Hộp thư hiện tại an toàn — chưa phát hiện lộ SĐT công khai hay đối thủ spam.
          </div>
        )}

        {/* Paste comment to test */}
        <div className="space-y-2 pt-1">
          <textarea
            rows={2}
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            placeholder="Dán bình luận từ bài quảng cáo vào đây để quét lộ SĐT, đối thủ cướp đơn hoặc khiếu nại..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs leading-relaxed"
          />
          {scanInput.trim() && (
            manualAlerts.length > 0 ? (
              <div className="space-y-1.5">
                {manualAlerts.map((alert) => (
                  <div
                    key={alert.category}
                    className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 px-3 py-2 text-xs text-rose-800 dark:text-rose-200"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">{alert.label}</div>
                      <div className="text-[11px] opacity-90">{alert.action}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Bình luận an toàn — có thể giữ hiển thị và phản hồi công khai.
              </div>
            )
          )}
        </div>
      </div>

      {/* 2. Sales Objection Playbook */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Kịch Bản Xử Lý Từ Chối (Sales Playbook)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">{filteredScripts.length} mẫu</span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tình huống (giá cao, cà phê trộn, VAT, đổi nguồn...)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] pl-8 pr-3 py-2 text-xs"
          />
        </div>

        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {filteredScripts.map((script) => (
            <div
              key={script.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-3.5 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  “{script.objection}”
                </h4>
                <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0">
                  {script.tag}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">{script.reply}</p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onInsertReply(script.reply)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition"
                >
                  <CornerDownLeft className="w-3 h-3 text-[#C6A667]" />
                  Chèn vào trả lời
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(script)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] text-slate-700 dark:text-slate-200 px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition"
                >
                  {copiedId === script.id ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Sao chép
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
