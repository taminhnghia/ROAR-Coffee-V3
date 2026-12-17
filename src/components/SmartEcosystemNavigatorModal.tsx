import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Search, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  SITUATIONAL_PLAYBOOKS,
  searchEcosystem,
} from '../lib/smartEcosystemNavigator';

interface SmartEcosystemNavigatorModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_PROMPTS_VI = [
  'mở quán 30m²',
  'espresso bị chua',
  'uống giảm cân không mất ngủ',
  'chơi cờ với bạn 1v1',
  'tặng quà sếp 500k',
  'bán máy pha cũ',
  'đo first crack rang cà phê',
];

const SAMPLE_PROMPTS_EN = [
  'open 30m² cafe',
  'fix sour espresso',
  'weight loss coffee',
  'play chess 1v1',
  'executive gift 500k',
  'sell used espresso machine',
];

export default function SmartEcosystemNavigatorModal({
  open,
  onClose,
}: SmartEcosystemNavigatorModalProps) {
  const { lang, localePath } = useI18n();
  const navigate = useNavigate();
  const isVi = lang === 'vi';
  const [query, setQuery] = useState('');

  const { matchedPlaybook, destinations } = useMemo(() => searchEcosystem(query), [query]);

  if (!open) return null;

  const go = (path: string) => {
    onClose();
    navigate(localePath(path));
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-start justify-center pt-12 sm:pt-20 px-4 pb-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-[#EFEAE0] dark:border-[#243830] flex items-center gap-3">
          <Compass className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isVi
                ? 'Mô tả tình huống của bạn (vd: "mở quán 30m²", "espresso bị chua", "chơi cờ với bạn")...'
                : 'Describe your situation (e.g., "open 30m² cafe", "sour espresso", "play 1v1")...'
            }
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base focus:outline-none text-[#17261F] dark:text-[#EDF4EF]"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]"
            aria-label="Close navigator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 max-h-[70vh] overflow-y-auto space-y-5">
          {/* Quick Situation Starters */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667] mb-2">
              {isVi ? 'GỢI Ý TÌNH HUỐNG PHỔ BIẾN' : 'POPULAR SITUATIONS'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(isVi ? SAMPLE_PROMPTS_VI : SAMPLE_PROMPTS_EN).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setQuery(prompt)}
                  className="px-3 py-1.5 rounded-lg border border-[#E4DDD0] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-xs font-medium hover:border-[#00552B] dark:hover:border-[#C6A667]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Matched 3-Step Guided Workflow */}
          {matchedPlaybook && (
            <div className="p-4 rounded-2xl bg-[#00552B]/6 dark:bg-[#1D2D26] border border-[#00552B]/30 dark:border-[#C6A667]/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                <Sparkles className="w-4 h-4" />
                {isVi ? 'LỘ TRÌNH 3 BƯỚC GỢI Ý CHO BẠN' : 'GUIDED 3-STEP WORKFLOW'}
              </div>
              <div>
                <div className="font-bold text-sm">
                  {isVi ? matchedPlaybook.promptVi : matchedPlaybook.promptEn}
                </div>
                <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-0.5">
                  {isVi ? matchedPlaybook.summaryVi : matchedPlaybook.summaryEn}
                </p>
              </div>
              <div className="space-y-2">
                {matchedPlaybook.steps.map((st, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => go(st.path)}
                    className="w-full text-left p-3 rounded-xl bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B] dark:hover:border-[#C6A667] flex items-center justify-between gap-3 transition-colors"
                  >
                    <span className="text-xs font-semibold">
                      {isVi ? st.stepTitleVi : st.stepTitleEn}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0">
                      {isVi ? st.actionLabelVi : st.actionLabelEn}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Direct Destinations */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#61756B] dark:text-[#96ACA1] mb-2">
              {query.trim()
                ? isVi ? 'CÔNG CỤ & TÍNH NĂNG PHÙ HỢP' : 'MATCHING TOOLS & HUBS'
                : isVi ? 'TÍNH NĂNG NỔI BẬT TRÊN ROAR' : 'FEATURED ROAR DESTINATIONS'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {destinations.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => go(dest.path)}
                  className="text-left p-3 rounded-xl border border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
                >
                  <div className="font-bold text-xs text-[#17261F] dark:text-[#EDF4EF] flex items-center justify-between gap-2">
                    <span className="truncate">{isVi ? dest.titleVi : dest.titleEn}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#4A5E54] dark:text-[#A3B8AE] mt-1 line-clamp-2">
                    {isVi ? dest.descVi : dest.descEn}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {!query.trim() && (
            <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#243830] flex items-center justify-between text-xs text-[#61756B] dark:text-[#96ACA1]">
              <span>
                {SITUATIONAL_PLAYBOOKS.length} {isVi ? 'lộ trình tình huống sẵn sàng' : 'guided playbooks ready'}
              </span>
              <button
                type="button"
                onClick={() => go('/tim-nhanh')}
                className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
              >
                <Search className="w-3.5 h-3.5" />
                {isVi ? 'Mở trang Điều Hướng đầy đủ' : 'Open full Navigator page'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
