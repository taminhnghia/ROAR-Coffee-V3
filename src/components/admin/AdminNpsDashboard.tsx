import React, { useEffect, useState } from 'react';
import { BarChart3, HeartHandshake, RefreshCw, Smile, Meh, Frown } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import type { NpsSurveyRecord } from '../../lib/staticEnterpriseRuntime';

interface NpsSummary {
  total: number;
  promoters: number;
  passives: number;
  detractors: number;
  npsScore: number;
  avgScore: number;
}

export const AdminNpsDashboard: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch } = useStore();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<NpsSummary>({
    total: 0,
    promoters: 0,
    passives: 0,
    detractors: 0,
    npsScore: 0,
    avgScore: 0,
  });
  const [surveys, setSurveys] = useState<NpsSurveyRecord[]>([]);
  const [bucketFilter, setBucketFilter] = useState<'all' | 'promoter' | 'passive' | 'detractor'>('all');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/nps');
      if (res.ok) {
        const d = await res.json();
        if (d.summary) setSummary(d.summary);
        if (Array.isArray(d.surveys)) setSurveys(d.surveys);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filtered = surveys.filter((s) => {
    if (bucketFilter === 'promoter') return s.score >= 9;
    if (bucketFilter === 'passive') return s.score >= 7 && s.score <= 8;
    if (bucketFilter === 'detractor') return s.score <= 6;
    return true;
  });

  const pPct = summary.total > 0 ? Math.round((summary.promoters / summary.total) * 100) : 0;
  const paPct = summary.total > 0 ? Math.round((summary.passives / summary.total) * 100) : 0;
  const dPct = summary.total > 0 ? Math.round((summary.detractors / summary.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>{t('Khảo Sát Hài Lòng Sau Bán & Chỉ Số NPS', 'Post-Sale Satisfaction & NPS Analytics')}</span>
          </p>
          <h2 className="text-xl font-bold">{t('Bảng Chỉ Số Net Promoter Score (NPS)', 'Net Promoter Score (NPS) Dashboard')}</h2>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('Làm mới', 'Refresh')}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-[#003D25] text-white border border-[#C6A667]/35">
          <p className="text-[10px] font-mono uppercase text-[#E6C987]">NPS SCORE</p>
          <p className="text-3xl font-bold font-mono tabular-nums mt-1">
            {summary.npsScore > 0 ? `+${summary.npsScore}` : summary.npsScore}
          </p>
          <p className="text-[11px] text-white/70 mt-0.5">%Promoters − %Detractors</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10">
          <p className="text-[10px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {t('Điểm trung bình', 'Avg Score')}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#00552B] dark:text-[#E6C987]">
            {summary.avgScore} / 10
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {summary.total} {t('lượt khảo sát', 'responses')}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
          <p className="text-[10px] font-mono uppercase text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
            <Smile className="w-3.5 h-3.5" /> Promoters (9–10)
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-700 dark:text-emerald-300">
            {summary.promoters} <span className="text-xs font-normal">({pPct}%)</span>
          </p>
        </div>

        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25">
          <p className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
            <Meh className="w-3.5 h-3.5" /> Passives (7–8)
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-700 dark:text-amber-300">
            {summary.passives} <span className="text-xs font-normal">({paPct}%)</span>
          </p>
        </div>

        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25">
          <p className="text-[10px] font-mono uppercase text-red-700 dark:text-red-300 inline-flex items-center gap-1">
            <Frown className="w-3.5 h-3.5" /> Detractors (0–6)
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-red-700 dark:text-red-300">
            {summary.detractors} <span className="text-xs font-normal">({dPct}%)</span>
          </p>
        </div>
      </div>

      {/* Distribution Bar */}
      {summary.total > 0 && (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Phân bổ nhóm hài lòng khách hàng', 'Customer Satisfaction Breakdown')}
            </span>
            <span className="font-mono text-[11px]">
              {pPct}% / {paPct}% / {dPct}%
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#202020]/10 dark:bg-white/10">
            {pPct > 0 && <div className="bg-emerald-500 h-full" style={{ width: `${pPct}%` }} />}
            {paPct > 0 && <div className="bg-amber-400 h-full" style={{ width: `${paPct}%` }} />}
            {dPct > 0 && <div className="bg-red-500 h-full" style={{ width: `${dPct}%` }} />}
          </div>
        </div>
      )}

      {/* Filter Tabs + Responses Table */}
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{t('Phản hồi sau bán hàng gần đây', 'Recent Post-Sale Responses')}</h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: 'all', label: t('Tất cả', 'All') },
                { id: 'promoter', label: 'Promoters (9-10)' },
                { id: 'passive', label: 'Passives (7-8)' },
                { id: 'detractor', label: 'Detractors (0-6)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBucketFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  bucketFilter === f.id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Chưa có phản hồi nào trong nhóm lọc này.', 'No survey responses in this filter.')}
          </div>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
            {filtered.map((s) => (
              <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold ${
                        s.score >= 9
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : s.score >= 7
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {s.score}/10
                    </span>
                    <span className="font-bold">{s.customer_name}</span>
                    {s.order_number && (
                      <span className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667]">
                        #{s.order_number}
                      </span>
                    )}
                  </div>
                  {Array.isArray(s.tags) && s.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {s.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[10px]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {s.comment && (
                    <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">“{s.comment}”</p>
                  )}
                </div>
                <span className="text-[11px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 shrink-0">
                  {s.created_at}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
