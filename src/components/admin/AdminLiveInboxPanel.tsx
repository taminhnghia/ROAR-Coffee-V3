import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Ticket,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import { useStore, type Product } from '../../context/StoreContext';
import {
  getFirebaseAuth,
  isFirebaseAdminUser,
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../../lib/firebaseClient';
import {
  sendAdminSupportReply,
  subscribeAllSupportThreadsAdmin,
  subscribeSupportMessages,
  updateSupportThreadStatus,
  type SupportChatMessage,
  type SupportChatOfferItem,
  type SupportChatThread,
} from '../../lib/liveInboxCloud';

interface AdminLiveInboxPanelProps {
  customers: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  products: Product[];
}

const QUICK_REPLIES = [
  'Chào bạn! ROAR Coffee đã nhận tin nhắn, bạn đang tìm gu cà phê rang mộc pha Phin, Espresso hay Pour-over ạ?',
  'Đơn hàng của bạn đang được xưởng rang mới và đóng gói, mã vận đơn sẽ cập nhật ngay trong tài khoản thành viên.',
  'Với quán cà phê cần giá sỉ B2B từ 10kg/tháng, ROAR tặng kèm mẫu thử 500g và hỗ trợ dial-in công thức trực tiếp!',
];

export default function AdminLiveInboxPanel({
  customers,
  orders,
  products,
}: AdminLiveInboxPanelProps) {
  const { formatPrice, showToast } = useStore();
  const [fbReady, setFbReady] = useState(false);
  const [isAdminFb, setIsAdminFb] = useState(false);

  const [threads, setThreads] = useState<SupportChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string>('');
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [threadFilter, setThreadFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [searchText, setSearchText] = useState('');

  // Composer state
  const [replyText, setReplyText] = useState('');
  const [composerMode, setComposerMode] = useState<'text' | 'voucher' | 'cart_offer'>('text');
  const [voucherCode, setVoucherCode] = useState('ROARVIP10');
  const [voucherTitle, setVoucherTitle] = useState('Voucher ưu đãi riêng từ CSKH ROAR (-10%)');
  const [cartOfferTitle, setCartOfferTitle] = useState('Combo cà phê ROAR gợi ý riêng cho bạn');
  const [cartOfferItems, setCartOfferItems] = useState<SupportChatOfferItem[]>([]);
  const [selectedProdId, setSelectedProdId] = useState<number>(products[0]?.id || 0);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeFirebaseAuth((u) => {
      setIsAdminFb(isFirebaseAdminUser(u));
      setFbReady(true);
    });
  }, []);

  useEffect(() => {
    if (!isAdminFb) return;
    const unsub = subscribeAllSupportThreadsAdmin(
      (list) => {
        setThreads(list);
        if (!selectedChatId && list.length > 0) {
          setSelectedChatId(list[0].chatId);
        }
      },
      (err) => {
        showToast(err.message);
      }
    );
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminFb]);

  useEffect(() => {
    if (!selectedChatId || !isAdminFb) {
      setMessages([]);
      return;
    }
    return subscribeSupportMessages(selectedChatId, (list) => setMessages(list));
  }, [selectedChatId, isAdminFb]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filteredThreads = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return threads.filter((t) => {
      if (threadFilter !== 'all' && t.status !== threadFilter) return false;
      if (!q) return true;
      return `${t.customerName} ${t.customerEmail} ${t.memberCode} ${t.lastMessage}`
        .toLowerCase()
        .includes(q);
    });
  }, [threads, threadFilter, searchText]);

  const activeThread = useMemo(
    () => threads.find((t) => t.chatId === selectedChatId) || null,
    [threads, selectedChatId]
  );

  // Customer 360 lookup from Admin CMS state
  const customer360 = useMemo(() => {
    if (!activeThread) return null;
    const emailLower = (activeThread.customerEmail || '').toLowerCase();
    const matchedCustomer = customers.find(
      (c) =>
        (emailLower && String(c.email || '').toLowerCase() === emailLower) ||
        (activeThread.memberCode && String(c.member_code || '') === activeThread.memberCode)
    );
    const matchedOrders = orders
      .filter(
        (o) =>
          (emailLower && String(o.customer_email || o.email || '').toLowerCase() === emailLower) ||
          (matchedCustomer && Number(o.user_id) === Number(matchedCustomer.id))
      )
      .slice(0, 5);
    return { customer: matchedCustomer || null, orders: matchedOrders };
  }, [activeThread, customers, orders]);

  const handleAddProductToOffer = () => {
    const prod = products.find((p) => p.id === Number(selectedProdId)) || products[0];
    if (!prod) return;
    const firstVar = prod.variants?.[0];
    setCartOfferItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          productId: prod.id,
          slug: prod.slug,
          sku: firstVar?.sku || prod.sku,
          nameVi: prod.name_vi,
          nameEn: prod.name_en,
          variantLabel: firstVar?.label || '250g',
          unitPriceVnd: Number(firstVar?.priceVnd || prod.price_vnd || 180000),
          unitPriceUsd: Number(firstVar?.priceUsd || prod.price_usd || 8),
          quantity: 1,
          imageKey: prod.image_key || '',
        },
      ];
    });
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || sending) return;
    const finalMessage =
      replyText.trim() ||
      (composerMode === 'voucher'
        ? `ROAR gửi tặng bạn mã ưu đãi ${voucherCode.trim().toUpperCase()} — bấm nút bên dưới để áp dụng ngay!`
        : composerMode === 'cart_offer'
          ? 'ROAR đã chuẩn bị sẵn giỏ hàng phù hợp với gu của bạn — bấm 1 chạm để thêm vào giỏ & thanh toán!'
          : '');

    if (!finalMessage) return;
    if (composerMode === 'cart_offer' && cartOfferItems.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 sản phẩm cho Giỏ hàng gợi ý.');
      return;
    }

    setSending(true);
    try {
      await sendAdminSupportReply({
        chatId: activeThread.chatId,
        text: finalMessage,
        adminName: getFirebaseAuth().currentUser?.displayName || 'ROAR CSKH',
        offerType: composerMode === 'text' ? 'none' : composerMode,
        offerCode: composerMode !== 'text' ? voucherCode.trim().toUpperCase() : '',
        offerTitle:
          composerMode === 'voucher'
            ? voucherTitle
            : composerMode === 'cart_offer'
              ? cartOfferTitle
              : '',
        offerItems: composerMode === 'cart_offer' ? cartOfferItems : [],
        currentUnreadForCustomer: activeThread.unreadForCustomer || 0,
      });
      setReplyText('');
      if (composerMode === 'cart_offer') setCartOfferItems([]);
      setComposerMode('text');
      showToast('Đã gửi phản hồi trực tiếp tới khách hàng.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  if (fbReady && !isAdminFb) {
    return (
      <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-8 text-center max-w-lg mx-auto my-6 space-y-3">
        <MessageSquare className="w-10 h-10 text-[#00552B] dark:text-[#C6A667] mx-auto" />
        <h3 className="text-lg font-bold">Kết Nối Google Quản Trị Để Mở Hộp Thư CSKH Live</h3>
        <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE]">
          Hộp thư CSKH Live đồng bộ thời gian thực qua Firestore, yêu cầu đăng nhập tài khoản Google quản trị
          (roarcoffee.vn@gmail.com).
        </p>
        <button
          type="button"
          onClick={() => signInWithGoogleSmart()}
          className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold"
        >
          Đăng nhập Google Quản Trị
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[640px]">
      {/* Column 1: Threads List (3 cols) */}
      <div className="lg:col-span-3 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-[#EFEAE0] dark:border-[#243830] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Hộp Thư CSKH Live</h3>
            <span className="text-xs font-mono tabular-nums text-[#61756B] dark:text-[#96ACA1]">
              {filteredThreads.length} hội thoại
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#61756B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm tên, email, mã TV..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['all', 'open', 'resolved'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setThreadFilter(f)}
                className={`py-1 rounded-lg text-[11px] font-semibold ${
                  threadFilter === f
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F4EFE6] dark:bg-[#1D2D26] text-[#4A5E54] dark:text-[#A3B8AE]'
                }`}
              >
                {f === 'all' ? 'Tất cả' : f === 'open' ? 'Đang mở' : 'Đã xong'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EFEAE0] dark:divide-[#243830]">
          {filteredThreads.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#61756B] dark:text-[#96ACA1]">
              Chưa có hội thoại trực tuyến nào. Khách hàng có thể bắt đầu chat từ góc phải màn hình hoặc trang /support-chat.
            </div>
          ) : (
            filteredThreads.map((t) => {
              const selected = t.chatId === selectedChatId;
              return (
                <button
                  key={t.chatId}
                  type="button"
                  onClick={() => setSelectedChatId(t.chatId)}
                  className={`w-full text-left p-3.5 transition-colors ${
                    selected
                      ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/12'
                      : 'hover:bg-[#F8F5EF] dark:hover:bg-[#1D2D26]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs truncate">{t.customerName}</span>
                    {t.unreadForAdmin > 0 && (
                      <span className="text-[11px] font-extrabold tabular-nums text-white bg-[#00552B] px-1.5 py-0.5 rounded">
                        {t.unreadForAdmin}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1] truncate mt-0.5">
                    {t.lastMessage || 'Bắt đầu hội thoại mới'}
                  </div>
                  <div className="text-[10px] text-[#8F6E2E] dark:text-[#C6A667] mt-1 font-mono">
                    {t.status === 'resolved' ? 'ĐÃ XONG' : 'ĐANG MỞ'} · {t.memberCode || t.customerEmail || 'Khách'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Column 2: Real-Time Conversation & In-Chat Offer Builder (6 cols) */}
      <div className="lg:col-span-6 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl flex flex-col overflow-hidden">
        {activeThread ? (
          <>
            {/* Thread Header */}
            <div className="p-3.5 border-b border-[#EFEAE0] dark:border-[#243830] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm">{activeThread.customerName}</div>
                <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                  {activeThread.customerEmail || activeThread.chatId}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSupportThreadStatus(
                    activeThread.chatId,
                    activeThread.status === 'resolved' ? 'open' : 'resolved'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] text-xs font-semibold hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26] whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#57D192]" />
                {activeThread.status === 'resolved' ? 'Mở lại hội thoại' : 'Đánh dấu Đã xử lý'}
              </button>
            </div>

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F3] dark:bg-[#111C17] max-h-[380px]">
              {messages.map((m) => {
                const isAdmin = m.senderRole === 'admin';
                return (
                  <div key={m.msgId} className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
                    <div className="text-[10px] text-[#61756B] dark:text-[#96ACA1] mb-0.5 px-1">
                      {m.senderName}
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        isAdmin
                          ? 'bg-[#00552B] text-white rounded-br-sm'
                          : 'bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#2C4238] rounded-bl-sm'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      {m.offerType === 'voucher' && m.offerCode && (
                        <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-white/15 text-[11px] font-mono">
                          Voucher: {m.offerCode}
                        </div>
                      )}
                      {m.offerType === 'cart_offer' && m.offerItems?.length > 0 && (
                        <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-white/15 text-[11px]">
                          Giỏ hàng gợi ý: {m.offerItems.length} sản phẩm
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Quick Replies + Offer Mode Switcher */}
            <div className="p-3.5 border-t border-[#EFEAE0] dark:border-[#243830] space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setComposerMode('text')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    composerMode === 'text'
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F4EFE6] dark:bg-[#1D2D26]'
                  }`}
                >
                  Tin nhắn thường
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode('voucher')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    composerMode === 'voucher'
                      ? 'bg-[#8F6E2E] text-white'
                      : 'bg-[#F4EFE6] dark:bg-[#1D2D26]'
                  }`}
                >
                  <Ticket className="w-3 h-3" />
                  Gửi Voucher 1 chạm
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode('cart_offer')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    composerMode === 'cart_offer'
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F4EFE6] dark:bg-[#1D2D26]'
                  }`}
                >
                  <ShoppingBag className="w-3 h-3" />
                  Tạo Giỏ Chốt Đơn Trong Chat
                </button>
              </div>

              {/* Quick reply shortcuts */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {QUICK_REPLIES.map((qr, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setReplyText(qr)}
                    className="shrink-0 max-w-[200px] truncate px-2.5 py-1 rounded-lg border border-[#E4DDD0] dark:border-[#2C4238] text-[11px] hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]"
                  >
                    Mẫu {i + 1}: {qr}
                  </button>
                ))}
              </div>

              {/* Voucher Composer */}
              {composerMode === 'voucher' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#C6A667]/50">
                  <input
                    type="text"
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                    placeholder="Mã voucher (vd: ROARVIP10)"
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs font-mono uppercase"
                  />
                  <input
                    type="text"
                    value={voucherTitle}
                    onChange={(e) => setVoucherTitle(e.target.value)}
                    placeholder="Tiêu đề ưu đãi..."
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs"
                  />
                </div>
              )}

              {/* Prebuilt Cart Offer Composer */}
              {composerMode === 'cart_offer' && (
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#00552B]/40 space-y-2">
                  <input
                    type="text"
                    value={cartOfferTitle}
                    onChange={(e) => setCartOfferTitle(e.target.value)}
                    placeholder="Tiêu đề giỏ hàng gợi ý..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs"
                  />
                  <div className="flex gap-2">
                    <select
                      value={selectedProdId}
                      onChange={(e) => setSelectedProdId(Number(e.target.value))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D4CBB9] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name_vi} — {formatPrice(p.variants?.[0]?.priceVnd || p.price_vnd)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddProductToOffer}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm SP
                    </button>
                  </div>
                  {cartOfferItems.length > 0 && (
                    <div className="space-y-1">
                      {cartOfferItems.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[11px] bg-white dark:bg-[#16221D] px-2.5 py-1.5 rounded-lg">
                          <span className="truncate">
                            {it.quantity}× {it.nameVi} ({it.variantLabel})
                          </span>
                          <button
                            type="button"
                            onClick={() => setCartOfferItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-600 p-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSendReply} className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Nhập câu trả lời CSKH..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-xs"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Gửi
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#61756B] dark:text-[#96ACA1]">
            Chọn một cuộc trò chuyện ở cột bên trái để phản hồi & chốt đơn trực tiếp.
          </div>
        )}
      </div>

      {/* Column 3: Customer 360 Context Panel (3 cols) */}
      <div className="lg:col-span-3 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
          <User className="w-4 h-4" />
          Hồ Sơ Khách Hàng 360°
        </div>

        {!activeThread ? (
          <p className="text-xs text-[#61756B] dark:text-[#96ACA1]">
            Dữ liệu hạng thành viên, ví ROAR và lịch sử đơn hàng của khách sẽ hiển thị tự động tại đây.
          </p>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26] space-y-1">
              <div className="font-bold text-sm">{activeThread.customerName}</div>
              <div className="text-[#61756B] dark:text-[#96ACA1] break-all">
                {activeThread.customerEmail || 'Chưa có email'}
              </div>
              {activeThread.memberCode && (
                <div className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] font-bold">
                  {activeThread.memberCode}
                </div>
              )}
            </div>

            {customer360?.customer ? (
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div className="p-2.5 rounded-xl border border-[#E4DDD0] dark:border-[#2C4238]">
                  <div className="text-[10px] text-[#61756B] dark:text-[#96ACA1]">Hạng TV</div>
                  <div className="font-bold mt-0.5 text-[#00552B] dark:text-[#C6A667]">
                    {String(customer360.customer.tier || 'Member')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-[#E4DDD0] dark:border-[#2C4238]">
                  <div className="text-[10px] text-[#61756B] dark:text-[#96ACA1]">Ví ROAR</div>
                  <div className="font-bold mt-0.5 flex items-center gap-1">
                    <Wallet className="w-3 h-3 text-[#8F6E2E]" />
                    {formatPrice(Number(customer360.customer.wallet_balance_vnd || 0))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">
                Khách vãng lai / chưa liên kết hồ sơ thành viên nội bộ.
              </div>
            )}

            <div>
              <div className="font-bold text-xs mb-2">
                Đơn hàng gần nhất ({customer360?.orders.length || 0})
              </div>
              {customer360 && customer360.orders.length > 0 ? (
                <div className="divide-y divide-[#EFEAE0] dark:divide-[#243830]">
                  {customer360.orders.map((o, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between gap-2 tabular-nums">
                      <div className="min-w-0">
                        <div className="font-mono font-bold truncate">
                          {String(o.order_code || `#${o.id}`)}
                        </div>
                        <div className="text-[10px] text-[#61756B] dark:text-[#96ACA1]">
                          {String(o.status || 'pending')}
                        </div>
                      </div>
                      <div className="font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
                        {formatPrice(Number(o.total_vnd || 0))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#61756B] dark:text-[#96ACA1]">Chưa có đơn hàng nào.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
