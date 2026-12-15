import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Check, Copy, Plus, Search, Send, Trash2, X } from 'lucide-react';

export interface SocialFlowSnippet {
  id: string;
  shortcut: string;
  category: 'Thanh toán' | 'Chốt đơn' | 'B2B Sỉ' | 'CSKH';
  title: string;
  body: string;
  isSystem?: boolean;
}

const SNIPPETS_STORAGE_KEY = 'roar_socialflow_quick_snippets_v11';

const DEFAULT_SNIPPETS: SocialFlowSnippet[] = [
  {
    id: 'roar-vietqr',
    shortcut: '/vietqr',
    category: 'Thanh toán',
    title: 'Thông tin chuyển khoản & VietQR ROAR',
    body: 'Dạ em gửi anh/chị thông tin thanh toán ROAR COFFEE® ạ:\n• Thanh toán quét VietQR tự động xác nhận ngay tại trang đơn hàng.\n• Hoặc chuyển khoản ghi nội dung: [Mã đơn / SĐT anh/chị].\nChuyển xong xưởng đóng gói mẻ rang mới nhất gửi đi ngay ạ!',
    isSystem: true,
  },
  {
    id: 'roar-shipping',
    shortcut: '/giaohang',
    category: 'Chốt đơn',
    title: 'Chính sách giao hàng & đồng kiểm',
    body: 'Chính sách giao hàng ROAR COFFEE®:\n• Nội thành TP.HCM: Giao hỏa tốc 2H – 4H.\n• Toàn quốc: Nhận hàng 2 – 3 ngày, miễn phí ship theo bậc đơn.\n• Được kiểm tra tem ngày rang & bao bì nguyên vẹn trước khi nhận. Đổi mới 1–1 nếu có lỗi vận chuyển ạ!',
    isSystem: true,
  },
  {
    id: 'roar-b2b',
    shortcut: '/gia-si',
    category: 'B2B Sỉ',
    title: 'Chào chủ quán B2B & hẹn gửi mẫu thử',
    body: 'Chào anh/chị, cảm ơn đã quan tâm nguồn hạt rang mộc sỉ ROAR COFFEE®!\n• Nguồn hạt trực tiếp Cầu Đất / Đắk Lắk, rang ổn định 100 mẻ như 1.\n• Hỗ trợ chiết khấu theo sản lượng tháng, xuất hóa đơn VAT & gửi bộ mẫu thử pha máy/phin.\nAnh/chị cho em xin sản lượng dự kiến/tháng và gu pha của quán để em gửi bảng giá tốt nhất nhé!',
    isSystem: true,
  },
  {
    id: 'roar-brew-phin',
    shortcut: '/pha-phin',
    category: 'CSKH',
    title: 'Công thức pha Phin chuẩn ROAR',
    body: 'Hướng dẫn pha Phin thơm đậm chuẩn ROAR:\n• 25g cà phê xay vừa + 80ml nước sôi 92–95°C.\n• Ủ 25ml nước đầu 45 giây cho nở đều hạt, sau đó châm tiếp 55ml.\n• Thời gian nhỏ giọt lý tưởng: 4–5 phút. Dùng ngon nhất sau ngày rang 5–25 ngày ạ!',
    isSystem: true,
  },
  {
    id: 'roar-trial99k',
    shortcut: '/dungthu',
    category: 'Chốt đơn',
    title: 'Giới thiệu Gói Trải Nghiệm 99K',
    body: 'Nếu anh/chị lần đầu thử ROAR, bên em có Gói Trải Nghiệm 99K (gồm bộ hương vị bán chạy nhất, rang mộc mới tuần này) để anh/chị test gu trước khi đặt định kỳ ạ. Em gửi link đặt nhanh 30 giây nhé!',
    isSystem: true,
  },
  {
    id: 'roar-review',
    shortcut: '/danhgia',
    category: 'CSKH',
    title: 'Cảm ơn nhận hàng & tặng mã tri ân -20K',
    body: 'ROAR COFFEE® cảm ơn anh/chị đã nhận hàng thành công ạ! Nếu ưng ý hương vị mẻ rang này, anh/chị chụp 1 tấm ảnh ly cà phê và để lại đánh giá giúp xưởng nhé — ROAR gửi tặng ngay mã tri ân cho đơn kế tiếp ạ!',
    isSystem: true,
  },
];

function loadSnippets(): SocialFlowSnippet[] {
  try {
    const raw = window.localStorage.getItem(SNIPPETS_STORAGE_KEY);
    if (!raw) return DEFAULT_SNIPPETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SNIPPETS;
  } catch {
    return DEFAULT_SNIPPETS;
  }
}

interface QuickSnippetsDrawerProps {
  open: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
  onInsertText?: (text: string) => void;
}

export const SocialFlowQuickSnippetsDrawer: React.FC<QuickSnippetsDrawerProps> = ({
  open,
  onClose,
  showToast,
  onInsertText,
}) => {
  const [snippets, setSnippets] = useState<SocialFlowSnippet[]>(() => loadSnippets());
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | SocialFlowSnippet['category']>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newShortcut, setNewShortcut] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<SocialFlowSnippet['category']>('Chốt đơn');
  const [newBody, setNewBody] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(SNIPPETS_STORAGE_KEY, JSON.stringify(snippets));
    } catch {
      // ignore
    }
  }, [snippets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snippets.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.shortcut.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q)
      );
    });
  }, [snippets, search, catFilter]);

  if (!open) return null;

  const handleCopy = (item: SocialFlowSnippet) => {
    navigator.clipboard?.writeText(item.body).then(
      () => {
        setCopiedId(item.id);
        showToast(`Đã sao chép mẫu ${item.shortcut}!`);
        window.setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1800);
      },
      () => showToast('Không thể sao chép vào clipboard.')
    );
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const sc = newShortcut.trim()
      ? newShortcut.trim().startsWith('/')
        ? newShortcut.trim()
        : `/${newShortcut.trim()}`
      : `/mau-${snippets.length + 1}`;
    const item: SocialFlowSnippet = {
      id: `custom-${Date.now()}`,
      shortcut: sc,
      category: newCategory,
      title: newTitle.trim(),
      body: newBody.trim(),
    };
    setSnippets((prev) => [item, ...prev]);
    setNewShortcut('');
    setNewTitle('');
    setNewBody('');
    setShowAdd(false);
    showToast(`Đã lưu mẫu trả lời nhanh ${sc}!`);
  };

  const handleDelete = (id: string) => {
    setSnippets((prev) => prev.filter((s) => s.id !== id));
    showToast('Đã xóa mẫu trả lời nhanh.');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div className="w-full max-w-md h-full bg-white dark:bg-[#111915] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Kho /Macros Trả Lời Nhanh</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sao chép 1 chạm cho Zalo, Messenger & Hộp thư
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm /vietqr, /gia-si, pha phin..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#00552B] text-white px-3 py-2 text-xs font-bold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#C6A667]" />
              Thêm mẫu
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'Chốt đơn', 'B2B Sỉ', 'Thanh toán', 'CSKH'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  catFilter === cat
                    ? 'bg-slate-900 dark:bg-[#C6A667] text-white dark:text-[#111111]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat === 'all' ? 'Tất cả' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Add Form */}
        {showAdd && (
          <form onSubmit={handleAdd} className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newShortcut}
                onChange={(e) => setNewShortcut(e.target.value)}
                placeholder="/ma-tat"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as SocialFlowSnippet['category'])}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="Chốt đơn">Chốt đơn</option>
                <option value="B2B Sỉ">B2B Sỉ</option>
                <option value="Thanh toán">Thanh toán</option>
                <option value="CSKH">CSKH</option>
              </select>
            </div>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tiêu đề mẫu trả lời"
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <textarea
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              rows={3}
              required
              placeholder="Nội dung tin nhắn mẫu..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-500"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-xs font-bold"
              >
                Lưu mẫu
              </button>
            </div>
          </form>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
                    {item.shortcut}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-[11px] text-slate-500 truncate">{item.category}</span>
                </div>
                {!item.isSystem && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                {item.body}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] text-white px-3 py-1.5 text-[11px] font-bold hover:bg-[#003D25]"
                >
                  {copiedId === item.id ? <Check className="w-3 h-3 text-[#C6A667]" /> : <Copy className="w-3 h-3 text-[#C6A667]" />}
                  {copiedId === item.id ? 'Đã chép' : 'Sao chép'}
                </button>
                {onInsertText && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertText(item.body);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Send className="w-3 h-3" />
                    Chèn vào soạn thảo
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SocialFlowQuickSnippetsDrawer;
