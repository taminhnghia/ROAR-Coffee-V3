import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Search, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  ECOSYSTEM_DESTINATIONS,
  SITUATIONAL_PLAYBOOKS,
  searchEcosystem,
} from '../lib/smartEcosystemNavigator';

export default function SmartNavigatorPage() {
  const { lang, localePath } = useI18n();
  const isVi = lang === 'vi';
  const [query, setQuery] = useState('');

  const { matchedPlaybook, destinations } = useMemo(() => searchEcosystem(query), [query]);

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] pb-16">
      {/* Header */}
      <div className="border-b border-[#E4DDD0] dark:border-[#243830] bg-white/90 dark:bg-[#131F1A]/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
            <Compass className="w-4 h-4" />
            ROAR SMART ECOSYSTEM NAVIGATOR
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#00552B] dark:text-[#E7F4EC]">
            {isVi ? 'Bạn Đang Cần Giải Quyết Tình Huống Gì Hôm Nay?' : 'What Coffee Goal Can We Guide You Through Today?'}
          </h1>
          <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] max-w-2xl mx-auto">
            {isVi
              ? 'Gõ bất kỳ nhu cầu thực tế nào — hệ thống điều hướng thông minh sẽ chọn sẵn lộ trình 3 bước từ hơn 160 trang, 22+ công cụ F&B, Học Viện, Đấu Trường 1v1 và Cửa Hàng ROAR.'
              : 'Type any real-world coffee goal to get a tailored 3-step workflow across our 160+ pages, 22+ F&B tools, Academy, Live PvP, and Store.'}
          </p>

          <div className="max-w-2xl mx-auto pt-2 relative">
            <Search className="w-5 h-5 text-[#61756B] absolute left-4 top-1/2 -translate-y-1/2 mt-1" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isVi
                  ? 'Thử gõ: "mở quán 30m²", "espresso bị chua", "uống giảm cân", "chơi cờ 1v1", "bán máy pha cũ"...'
                  : 'Try: "open 30m² cafe", "sour espresso", "weight loss coffee", "1v1 chess", "sell used machine"...'
              }
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl border-2 border-[#00552B]/30 dark:border-[#C6A667]/40 bg-white dark:bg-[#16221D] text-sm sm:text-base focus:outline-none focus:border-[#00552B]"
            />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Highlighted Guided Playbook when query matches */}
        {matchedPlaybook && (
          <section className="bg-white dark:bg-[#16221D] border-2 border-[#00552B] dark:border-[#C6A667] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Sparkles className="w-4 h-4" />
              {isVi ? 'LỘ TRÌNH 3 BƯỚC ĐỀ XUẤT' : 'RECOMMENDED 3-STEP WORKFLOW'}
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {isVi ? matchedPlaybook.promptVi : matchedPlaybook.promptEn}
              </h2>
              <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
                {isVi ? matchedPlaybook.summaryVi : matchedPlaybook.summaryEn}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {matchedPlaybook.steps.map((st, idx) => (
                <Link
                  key={idx}
                  to={localePath(st.path)}
                  className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B] dark:hover:border-[#C6A667] flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="text-sm font-semibold leading-snug">
                    {isVi ? st.stepTitleVi : st.stepTitleEn}
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    {isVi ? st.actionLabelVi : st.actionLabelEn}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* All Situational Playbooks Grid */}
        {!query.trim() && (
          <section className="space-y-3.5">
            <h2 className="text-base font-bold">
              {isVi ? 'Chọn Nhanh Theo Tình Huống Thực Tế' : 'Browse by Real-World Situation'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SITUATIONAL_PLAYBOOKS.map((pb) => (
                <div
                  key={pb.id}
                  className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-bold text-sm text-[#00552B] dark:text-[#E7F4EC]">
                    {isVi ? pb.promptVi : pb.promptEn}
                  </h3>
                  <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE]">
                    {isVi ? pb.summaryVi : pb.summaryEn}
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {pb.steps.map((st, idx) => (
                      <Link
                        key={idx}
                        to={localePath(st.path)}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-[#EFEAE0] dark:border-[#243830] hover:text-[#00552B] dark:hover:text-[#C6A667]"
                      >
                        <span className="truncate">{isVi ? st.stepTitleVi : st.stepTitleEn}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Direct Directory */}
        <section className="space-y-3.5">
          <h2 className="text-base font-bold">
            {query.trim()
              ? isVi ? 'Điểm Đến Phù Hợp Trong Hệ Sinh Thái' : 'Matching Ecosystem Tools & Pages'
              : isVi ? 'Toàn Bộ Điểm Đến Nổi Bật ROAR Coffee' : 'Key Destinations Across ROAR Coffee'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {(query.trim() ? destinations : ECOSYSTEM_DESTINATIONS).map((d) => (
              <Link
                key={d.id}
                to={localePath(d.path)}
                className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B] dark:hover:border-[#C6A667] rounded-2xl p-4 flex flex-col justify-between gap-2 transition-colors"
              >
                <div>
                  <div className="font-bold text-sm">{isVi ? d.titleVi : d.titleEn}</div>
                  <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1 leading-relaxed">
                    {isVi ? d.descVi : d.descEn}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] pt-1">
                  {isVi ? 'Mở ngay' : 'Open'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
