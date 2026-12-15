import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, Coffee, MapPin, MessageSquare, Star, Trophy, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { MemberAvatar, MemberAvatarUploader } from './MemberAvatar';
import { MediaImage } from './MediaImage';

interface PublicMemberProfile {
  id: number;
  fullName: string;
  memberCode: string;
  tier: string;
  role: string;
  avatarUrl: string;
  bio: string;
  city: string;
  joinedAt: string;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isSelf: boolean;
  stats: {
    postsCount: number;
    likesReceived: number;
    answersCount: number;
    reviewsCount: number;
    communityScore: number;
  };
  recentPosts: Array<{
    id: number;
    brew_method: string;
    ratio: string;
    temp_c: string;
    caption_vi: string;
    caption_en: string;
    image_url: string;
    product_slug: string;
    product_name_vi: string;
    hearts_count: number;
  }>;
  recentReviews: Array<{
    id: number;
    rating: number;
    comment: string;
    photo_url: string;
    verified_purchase: number;
    product_slug: string;
    product_name_vi: string;
    product_name_en: string;
  }>;
}

export const CommunityMemberProfileModal: React.FC<{
  memberId: number | null;
  onClose: () => void;
  onFollowChanged?: () => void;
}> = ({ memberId, onClose, onFollowChanged }) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [profile, setProfile] = useState<PublicMemberProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const loadProfile = async (id: number) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/community/members/${id}`);
      if (res.ok) {
        const data = await res.json();
        setProfile(data.member || null);
      } else {
        setProfile(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (memberId) {
      loadProfile(memberId);
    } else {
      setProfile(null);
    }
  }, [memberId]);

  if (!memberId) return null;

  const handleToggleFollow = async () => {
    if (!profile) return;
    if (!user) {
      showToast(t('Vui lòng đăng nhập để theo dõi thành viên ROAR.', 'Please sign in to follow ROAR members.'));
      return;
    }
    setFollowBusy(true);
    try {
      const res = await apiFetch(`/api/community/members/${profile.id}/follow`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setProfile((prev) =>
          prev
            ? { ...prev, isFollowing: Boolean(data.following), followersCount: Number(data.followersCount || 0) }
            : prev
        );
        onFollowChanged?.();
        showToast(
          data.following
            ? t(`Đã theo dõi ${profile.fullName}`, `Now following ${profile.fullName}`)
            : t(`Đã bỏ theo dõi ${profile.fullName}`, `Unfollowed ${profile.fullName}`)
        );
      } else {
        showToast(data.error || t('Không thể cập nhật theo dõi.', 'Could not update follow status.'));
      }
    } finally {
      setFollowBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto bg-white dark:bg-[#131F19] rounded-2xl border border-[#202020]/15 dark:border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Hồ sơ công khai thành viên ROAR COFFEE®', 'ROAR COFFEE® Public Member Profile')}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng', 'Close')}
            className="w-8 h-8 rounded-lg bg-[#F8F5EF] dark:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Đang tải hồ sơ thành viên...', 'Loading member profile...')}
            </div>
          ) : !profile ? (
            <div className="py-12 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Không tìm thấy thông tin thành viên.', 'Member profile not found.')}
            </div>
          ) : (
            <>
              {/* Identity Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <MemberAvatar name={profile.fullName} avatarUrl={profile.avatarUrl} size="xl" />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {profile.fullName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">{profile.tier}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {profile.city}
                      </span>
                      {profile.role === 'admin' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">ROAR Official Roaster</span>
                        </>
                      )}
                    </div>
                    {profile.bio && (
                      <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed pt-0.5">
                        {profile.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {profile.isSelf ? (
                    <MemberAvatarUploader
                      compact
                      onUpdated={(nextUrl) => {
                        setProfile((prev) => (prev ? { ...prev, avatarUrl: nextUrl } : prev));
                        onFollowChanged?.();
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={followBusy}
                      onClick={handleToggleFollow}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                        profile.isFollowing
                          ? 'bg-[#F8F5EF] dark:bg-white/10 text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/15 dark:border-white/15'
                          : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                      }`}
                    >
                      {profile.isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      <span>{profile.isFollowing ? t('Đang theo dõi', 'Following') : t('Theo dõi', 'Follow')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Metrics Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Người theo dõi', 'Followers')}</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {profile.followersCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Bài Khoe Ly', 'Brew Posts')}</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {profile.stats.postsCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Giải đáp Q&A', 'Q&A Answers')}</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                    {profile.stats.answersCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Điểm đóng góp', 'Community Score')}</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {profile.stats.communityScore}
                  </p>
                </div>
              </div>

              {/* Recent Brew Posts */}
              {profile.recentPosts.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Công thức pha đã chia sẻ', 'Shared Brew Recipes')}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.recentPosts.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden bg-[#F8F5EF]/50 dark:bg-[#0E1512]"
                      >
                        <div className="aspect-[16/10] bg-[#0B120E]">
                          <MediaImage imageKey={p.image_url} alt={p.brew_method} className="w-full h-full object-cover" />
                        </div>
                        <div className="p-3 space-y-1">
                          <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                            {p.brew_method} · {p.ratio} · {p.temp_c}
                          </p>
                          <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 line-clamp-2">
                            {lang === 'en' ? p.caption_en || p.caption_vi : p.caption_vi}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Product Reviews */}
              {profile.recentReviews.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Đánh giá sản phẩm gần đây', 'Recent Product Reviews')}
                  </h4>
                  <div className="space-y-2">
                    {profile.recentReviews.map((r) => (
                      <Link
                        key={r.id}
                        to={localePath(`/product/${r.product_slug}`)}
                        onClick={onClose}
                        className="block p-3 rounded-xl border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#00552B] dark:text-[#C6A667] truncate">
                            {lang === 'en' ? r.product_name_en : r.product_name_vi}
                          </span>
                          <span className="font-mono font-bold text-amber-600 shrink-0 tabular-nums">{r.rating} ★</span>
                        </div>
                        <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 mt-1 line-clamp-2">{r.comment}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface LeaderboardMember {
  rank: number;
  id: number;
  fullName: string;
  memberCode: string;
  tier: string;
  role: string;
  avatarUrl: string;
  city: string;
  postsCount: number;
  likesReceived: number;
  answersCount: number;
  reviewsCount: number;
  followersCount: number;
  score: number;
  isFollowing: boolean;
  isSelf: boolean;
}

export const CommunityLeaderboardPanel: React.FC = () => {
  const { t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [members, setMembers] = useState<LeaderboardMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/community/leaderboard');
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data.members) ? data.members : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, [user?.id, user?.avatarUrl]);

  const toggleFollow = async (member: LeaderboardMember) => {
    if (!user) {
      showToast(t('Đăng nhập để theo dõi các thành viên nổi bật ROAR.', 'Sign in to follow top ROAR members.'));
      return;
    }
    const res = await apiFetch(`/api/community/members/${member.id}/follow`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id
            ? { ...m, isFollowing: Boolean(data.following), followersCount: Number(data.followersCount || 0) }
            : m
        )
      );
      showToast(
        data.following
          ? t(`Đã theo dõi ${member.fullName}`, `Following ${member.fullName}`)
          : t(`Đã bỏ theo dõi ${member.fullName}`, `Unfollowed ${member.fullName}`)
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              {t('Bảng Vinh Danh Thành Viên & Barista Cộng Đồng', 'Community Barista & Contributor Leaderboard')}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Top Thành Viên Truyền Cảm Hứng ROAR', 'Top Inspiring ROAR Members')}
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t(
                'Nhấn vào bất kỳ thành viên nào để xem hồ sơ công khai, công thức pha đã chia sẻ và nhấn Theo dõi.',
                'Click any member to explore their public profile, shared brew recipes, and follow them.'
              )}
            </p>
          </div>

          {user ? (
            <MemberAvatarUploader compact onUpdated={loadLeaderboard} />
          ) : (
            <Link
              to={localePath('/account')}
              className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
            >
              {t('Đăng nhập để đổi ảnh đại diện', 'Sign In to Customize Avatar')}
            </Link>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Đang tải bảng xếp hạng thành viên...', 'Loading member leaderboard...')}
          </div>
        ) : members.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Chưa có dữ liệu bảng xếp hạng.', 'No leaderboard data yet.')}
          </div>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
            {members.map((m) => (
              <div key={m.id} className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                      m.rank === 1
                        ? 'bg-[#C6A667] text-[#111111]'
                        : m.rank <= 3
                          ? 'bg-[#00552B] text-[#E6C987]'
                          : 'bg-[#F8F5EF] dark:bg-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                    }`}
                  >
                    #{m.rank}
                  </span>

                  <MemberAvatar
                    name={m.fullName}
                    avatarUrl={m.avatarUrl}
                    size="md"
                    onClick={() => setSelectedMemberId(m.id)}
                  />

                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(m.id)}
                      className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate block text-left cursor-pointer"
                    >
                      {m.fullName}
                    </button>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                      <span>{m.tier}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.city}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {m.postsCount} {t('bài', 'posts')} / {m.answersCount} Q&A / {m.followersCount} {t('theo dõi', 'followers')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 ml-auto">
                  <div className="text-right">
                    <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {m.score.toLocaleString()} {t('điểm', 'pts')}
                    </p>
                    <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                      {m.likesReceived} ♥ · {m.reviewsCount} ★
                    </p>
                  </div>

                  {!m.isSelf && (
                    <button
                      type="button"
                      onClick={() => toggleFollow(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                        m.isFollowing
                          ? 'bg-[#F8F5EF] dark:bg-white/10 text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/15 dark:border-white/15'
                          : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                      }`}
                    >
                      {m.isFollowing ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      <span>{m.isFollowing ? t('Đang theo dõi', 'Following') : t('Theo dõi', 'Follow')}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CommunityMemberProfileModal
        memberId={selectedMemberId}
        onClose={() => setSelectedMemberId(null)}
        onFollowChanged={loadLeaderboard}
      />
    </div>
  );
};
