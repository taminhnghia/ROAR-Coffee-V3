import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Check, Pin, PinOff, Send, Share2, Sparkles, Users } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  findPinItemByPath,
  loadHubPinnedIds,
  MAX_HUB_PINS,
  subscribeHubPins,
  toggleHubPinById,
} from '../lib/pinnedUtilities';

export interface CommunityBridgeLink {
  label: string;
  path: string;
}

interface CommunityUtilityBridgeBarProps {
  /** Unique pin ID matching PINNABLE_UTILITIES_CATALOG (optional, falls back to current path match) */
  pinId?: string;
  /** Short title of the active utility for contextual community sharing */
  utilityLabel: string;
  /** Default suggested caption when user shares directly to ROAR Community Feed (Khoe Ly Sáng) */
  defaultShareCaption: string;
  /** Suggested brew method label for the community post */
  defaultBrewMethod?: string;
  /** Contextual links to matching Community Utilities */
  communityLinks: CommunityBridgeLink[];
}

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') return `/en${targetPath}`;
  if (pathname.startsWith('/vi/') || pathname === '/vi') return `/vi${targetPath}`;
  return targetPath;
}

export const CommunityUtilityBridgeBar: React.FC<CommunityUtilityBridgeBarProps> = ({
  pinId,
  utilityLabel,
  defaultShareCaption,
  defaultBrewMethod = 'Phin Truyền Thống',
  communityLinks,
}) => {
  const { apiFetch, user, showToast, refreshUser } = useStore();
  const location = useLocation();
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadHubPinnedIds());
  const [shareOpen, setShareOpen] = useState(false);
  const [caption, setCaption] = useState(defaultShareCaption);
  const [posting, setPosting] = useState(false);
  const [postedOk, setPostedOk] = useState(false);

  useEffect(() => subscribeHubPins(setPinnedIds), []);

  useEffect(() => {
    setCaption(defaultShareCaption);
    setPostedOk(false);
  }, [defaultShareCaption]);

  const resolvedPinId = pinId || findPinItemByPath(location.pathname)?.id;
  const isPinned = resolvedPinId ? pinnedIds.includes(resolvedPinId) : false;

  const handleTogglePin = () => {
    if (!resolvedPinId) return;
    const res = toggleHubPinById(resolvedPinId);
    if (res.limitReached) {
      showToast(`ROAR Hub chỉ ghim tối đa ${MAX_HUB_PINS} tiện ích — hãy bỏ ghim 1 mục trong ROAR Hub trước nhé.`);
      return;
    }
    showToast(
      res.added
        ? `Đã ghim "${utilityLabel}" vào hộp nổi ROAR Hub!`
        : `Đã bỏ ghim "${utilityLabel}" khỏi ROAR Hub.`
    );
  };

  const handlePublishToCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Hãy đăng nhập tài khoản ROAR để chia sẻ lên Cộng đồng & nhận +30 điểm thưởng!');
      return;
    }
    if (caption.trim().length < 5) {
      showToast('Nhập nội dung chia sẻ tối thiểu 5 ký tự nhé.');
      return;
    }
    setPosting(true);
    try {
      const res = await apiFetch('/api/community/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: 'TP. Hồ Chí Minh',
          brewMethod: defaultBrewMethod,
          ratio: '1:4',
          tempC: 92,
          brewTime: '03:30',
          caption: caption.trim(),
          productSlug: 'robusta-honey',
          fallbackImageUrl: '/assets/roasted-beans/robusta-s18-honey.jpg',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Chưa thể đăng bài lên Cộng đồng lúc này.');
        return;
      }
      setPostedOk(true);
      if (data.pointsAwarded > 0) {
        refreshUser();
        showToast(`Đã đăng chia sẻ lên Cộng đồng ROAR! (+${data.pointsAwarded} điểm thưởng)`);
      } else {
        showToast('Đã đăng chia sẻ lên Bảng tin Cộng đồng ROAR!');
      }
    } catch {
      showToast('Kết nối tạm gián đoạn, vui lòng thử lại.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="print:hidden rounded-2xl bg-white dark:bg-[#131F19] border border-[#00552B]/15 dark:border-[#C6A667]/25 px-4 py-3 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] mr-1">
            <Users className="w-3.5 h-3.5" />
            Kết nối Cộng đồng:
          </span>
          {communityLinks.map((lnk) => (
            <Link
              key={lnk.path}
              to={buildLocalizedPath(location.pathname, lnk.path)}
              className="px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-white/6 hover:bg-[#00552B]/10 dark:hover:bg-[#C6A667]/15 border border-[#202020]/10 dark:border-white/10 text-[11.5px] font-semibold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1 transition-colors"
            >
              <span>{lnk.label}</span>
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 hover:bg-[#00552B]/18 text-[#00552B] dark:text-[#E6CB8A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            {shareOpen ? 'Đóng chia sẻ' : 'Khoe lên Cộng đồng'}
          </button>

          {resolvedPinId && (
            <button
              type="button"
              onClick={handleTogglePin}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isPinned
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'bg-[#F8F5EF] dark:bg-white/6 text-[#202020] dark:text-[#F1EFEA] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
              }`}
            >
              {isPinned ? <PinOff className="w-3.5 h-3.5 text-[#E6CB8A]" /> : <Pin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />}
              {isPinned ? 'Đã ghim ROAR Hub' : 'Ghim vào ROAR Hub'}
            </button>
          )}
        </div>
      </div>

      {shareOpen && (
        <form
          onSubmit={handlePublishToCommunity}
          className="pt-2.5 border-t border-[#202020]/8 dark:border-white/10 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
            <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667]">
              <Sparkles className="w-3.5 h-3.5" />
              Đăng nhanh kết quả từ {utilityLabel} lên Bảng tin Khoe Ly Sáng (+30 điểm ROAR)
            </span>
            {!user && (
              <Link
                to={buildLocalizedPath(location.pathname, '/account')}
                className="font-bold text-[#00552B] dark:text-[#E6CB8A] underline"
              >
                Đăng nhập ngay →
              </Link>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Chia sẻ trải nghiệm cà phê của bạn với cộng đồng ROAR..."
              className="flex-1 px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
            />
            <button
              type="submit"
              disabled={posting}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {postedOk ? <Check className="w-3.5 h-3.5 text-[#E6CB8A]" /> : <Send className="w-3.5 h-3.5" />}
              {posting ? 'Đang đăng...' : postedOk ? 'Đã đăng lên Cộng đồng' : 'Đăng bài ngay'}
            </button>
            {postedOk && (
              <Link
                to={buildLocalizedPath(location.pathname, '/cong-dong')}
                className="px-3 py-2 rounded-xl bg-[#C6A667]/20 text-[#003D1F] dark:text-[#E6CB8A] text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0"
              >
                Xem bài <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
