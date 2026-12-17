import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, MessageSquare, ShoppingBag } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import LiveSupportChatPanel from '../components/LiveSupportChatPanel';

export default function SupportChatPage() {
  const { lang, localePath } = useI18n();
  const isVi = lang === 'vi';

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
              <MessageSquare className="w-3.5 h-3.5" />
              ROAR LIVE CONCIERGE & CSKH
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1 text-[#00552B] dark:text-[#E7F4EC]">
              {isVi ? 'Trò Chuyện Trực Tiếp Với CSKH ROAR' : 'Live Chat with ROAR Support'}
            </h1>
            <p className="text-xs sm:text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
              {isVi
                ? 'Hỗ trợ chọn gu hạt, báo giá sỉ B2B, theo dõi đơn hàng và nhận ưu đãi thanh toán 1 chạm ngay trong khung chat.'
                : 'Real-time consultation for bean selection, B2B quotes, order tracking, and 1-click checkout offers.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={localePath('/tim-nhanh')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-xs font-semibold hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26] whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              {isVi ? 'Điều hướng nhanh' : 'Smart Navigator'}
            </Link>
            <Link
              to={localePath('/cua-hang')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              {isVi ? 'Cửa hàng' : 'Shop'}
            </Link>
          </div>
        </div>

        <LiveSupportChatPanel />
      </div>
    </div>
  );
}
