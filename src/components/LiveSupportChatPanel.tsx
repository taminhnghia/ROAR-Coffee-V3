import React, { useEffect, useRef, useState } from 'react';
import { LogIn, Send, ShoppingBag, Ticket, UserCheck } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../lib/firebaseClient';
import {
  buildCustomerChatId,
  markCustomerReadThread,
  sendCustomerSupportMessage,
  subscribeCustomerSupportThread,
  subscribeSupportMessages,
  type SupportChatMessage,
  type SupportChatOfferItem,
  type SupportChatThread,
} from '../lib/liveInboxCloud';

interface LiveSupportChatPanelProps {
  compact?: boolean;
  onActionTriggered?: () => void;
}

export default function LiveSupportChatPanel({
  compact = false,
  onActionTriggered,
}: LiveSupportChatPanelProps) {
  const { lang } = useI18n();
  const {
    user,
    addToCart,
    setCartOpen,
    setPendingVoucherCode,
    formatPrice,
    showToast,
  } = useStore();
  const isVi = lang === 'vi';

  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [thread, setThread] = useState<SupportChatThread | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeFirebaseAuth((u) => setFbUser(u));
  }, []);

  useEffect(() => {
    if (!fbUser) {
      setThread(null);
      setMessages([]);
      return;
    }
    const chatId = buildCustomerChatId(fbUser.uid);
    const unsubThread = subscribeCustomerSupportThread(fbUser.uid, (t) => {
      setThread(t);
      if (t && t.unreadForCustomer > 0) {
        markCustomerReadThread(t.chatId);
      }
    });
    const unsubMsgs = subscribeSupportMessages(chatId, (list) => setMessages(list));
    return () => {
      unsubThread();
      unsubMsgs();
    };
  }, [fbUser]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      const res = await signInWithGoogleSmart();
      if (res.error) showToast(res.error);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await sendCustomerSupportMessage(
        draft,
        {
          name: user?.fullName || fbUser?.displayName || 'Khách hàng ROAR',
          email: user?.email || fbUser?.email || '',
          memberCode: user?.memberCode || '',
        },
        thread?.unreadForAdmin || 0
      );
      setDraft('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  const handleApplyVoucher = (code: string) => {
    setPendingVoucherCode(code);
    setCartOpen(true);
    onActionTriggered?.();
    showToast(
      isVi
        ? `Đã áp dụng mã ưu đãi ${code} vào giỏ hàng của bạn!`
        : `Voucher ${code} applied to your checkout!`
    );
  };

  const handleAcceptCartOffer = (items: SupportChatOfferItem[], offerCode?: string) => {
    for (const item of items) {
      addToCart({
        productId: Number(item.productId),
        slug: item.slug,
        sku: item.sku,
        nameVi: item.nameVi,
        nameEn: item.nameEn || item.nameVi,
        variantLabel: item.variantLabel || '250g',
        unitPriceVnd: Number(item.unitPriceVnd),
        unitPriceUsd: Number(item.unitPriceUsd || Math.round(item.unitPriceVnd / 25000)),
        quantity: Math.max(1, Number(item.quantity) || 1),
        imageKey: item.imageKey || '',
      });
    }
    if (offerCode) {
      setPendingVoucherCode(offerCode);
    }
    setCartOpen(true);
    onActionTriggered?.();
    showToast(
      isVi
        ? 'Đã thêm combo từ CSKH vào giỏ hàng — sẵn sàng thanh toán 1 chạm!'
        : 'Added curated CSKH bundle to your cart!'
    );
  };

  if (!fbUser) {
    return (
      <div className={`flex flex-col items-center justify-center text-center p-6 ${compact ? 'h-80' : 'min-h-[380px]'}`}>
        <UserCheck className="w-10 h-10 text-[#00552B] dark:text-[#C6A667] mb-3" />
        <h3 className="text-base font-bold text-[#17261F] dark:text-[#EDF4EF]">
          {isVi ? 'Chat Trực Tiếp Với Chuyên Viên ROAR' : 'Live Chat with ROAR Specialists'}
        </h3>
        <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1.5 max-w-xs leading-relaxed">
          {isVi
            ? 'Đăng nhập Google để trò chuyện trực tiếp, nhận tư vấn chọn hạt, mã voucher độc quyền và giỏ hàng chốt đơn 1 chạm.'
            : 'Sign in with Google for real-time consultation, exclusive voucher cards, and 1-click curated cart checkout.'}
        </p>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
        >
          <LogIn className="w-4 h-4" />
          {signingIn
            ? isVi ? 'Đang kết nối...' : 'Connecting...'
            : isVi ? 'Đăng nhập Google & Bắt Đầu Chat' : 'Sign in with Google to Chat'}
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? 'h-[370px]' : 'h-[540px]'} bg-[#FAF8F3] dark:bg-[#111C17] rounded-xl overflow-hidden border border-[#E4DDD0] dark:border-[#243830]`}>
      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-8 px-4">
            <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              {isVi ? 'Xin chào! Đội ngũ CSKH & Barista ROAR sẵn sàng hỗ trợ.' : 'Hello! ROAR Support & Barista team is ready to help.'}
            </div>
            <p className="text-[11px] text-[#61756B] dark:text-[#96ACA1] mt-1">
              {isVi
                ? 'Hãy nhắn nhu cầu của bạn (chọn gu cà phê, giá sỉ quán, đơn hàng...) để nhận tư vấn và ưu đãi ngay trong khung chat.'
                : 'Tell us your coffee taste, wholesale need, or order question to receive instant help & in-chat offers.'}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderRole === 'customer';
            const offerTotalVnd = (msg.offerItems || []).reduce(
              (s, it) => s + Number(it.unitPriceVnd || 0) * Number(it.quantity || 1),
              0
            );
            return (
              <div key={msg.msgId} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="text-[10px] text-[#61756B] dark:text-[#96ACA1] mb-0.5 px-1">
                  {msg.senderName}
                </div>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isMine
                      ? 'bg-[#00552B] text-white rounded-br-sm'
                      : 'bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#2C4238] text-[#17261F] dark:text-[#EDF4EF] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                  {/* 1-Click Voucher Card from Admin */}
                  {msg.offerType === 'voucher' && msg.offerCode && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#C6A667] text-[#17261F] dark:text-[#EDF4EF] space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8F6E2E] dark:text-[#C6A667]">
                        <Ticket className="w-3.5 h-3.5" />
                        {msg.offerTitle || (isVi ? 'Mã ưu đãi riêng từ ROAR' : 'Exclusive ROAR Voucher')}
                      </div>
                      <div className="font-mono font-extrabold text-sm tracking-wide text-[#00552B] dark:text-[#57D192]">
                        {msg.offerCode}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyVoucher(msg.offerCode)}
                        className="w-full py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold"
                      >
                        {isVi ? 'Áp dụng mã vào giỏ hàng' : 'Apply Voucher to Cart'}
                      </button>
                    </div>
                  )}

                  {/* 1-Click Prebuilt Cart Offer from Admin */}
                  {msg.offerType === 'cart_offer' && Array.isArray(msg.offerItems) && msg.offerItems.length > 0 && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#00552B] dark:border-[#C6A667] text-[#17261F] dark:text-[#EDF4EF] space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {msg.offerTitle || (isVi ? 'Giỏ hàng đề xuất từ CSKH' : 'Curated Cart Offer')}
                      </div>
                      <div className="divide-y divide-[#E4DDD0] dark:divide-[#243830] text-[11px]">
                        {msg.offerItems.map((it, idx) => (
                          <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                            <span className="truncate">
                              {it.quantity}× {isVi ? it.nameVi : it.nameEn || it.nameVi} ({it.variantLabel})
                            </span>
                            <span className="font-semibold tabular-nums shrink-0">
                              {formatPrice(Number(it.unitPriceVnd) * Number(it.quantity))}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-xs font-extrabold pt-1 tabular-nums">
                        <span>{isVi ? 'Tổng tạm tính' : 'Subtotal'}</span>
                        <span className="text-[#00552B] dark:text-[#C6A667]">{formatPrice(offerTotalVnd)}</span>
                      </div>
                      {msg.offerCode && (
                        <div className="text-[11px] text-[#8F6E2E] dark:text-[#C6A667] font-mono">
                          + Voucher: {msg.offerCode}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAcceptCartOffer(msg.offerItems, msg.offerCode)}
                        className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
                      >
                        {isVi ? 'Thêm vào Giỏ & Thanh Toán 1 Chạm' : 'Add Bundle & Checkout'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="p-2.5 bg-white dark:bg-[#16221D] border-t border-[#E4DDD0] dark:border-[#243830] flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={isVi ? 'Nhập tin nhắn cho CSKH ROAR...' : 'Type a message to ROAR Support...'}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-xs focus:outline-none focus:border-[#00552B]"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          className="p-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white shrink-0"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
