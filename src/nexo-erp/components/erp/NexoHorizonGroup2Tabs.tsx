import React, { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gavel,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import type { NexoHorizonState } from '../../types/nexoHorizon';
import type { HorizonApiCaller } from './NexoHorizonGroup1Tabs';

interface HorizonTabProps {
  state: NexoHorizonState;
  busyKey: string | null;
  onApiCall: HorizonApiCaller;
  onPreviewInvestorRoom?: (accessToken: string) => void;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

/* ============================================================================
 * TAB H3: INTERNAL PROCUREMENT REVERSE AUCTION ROOM
 * ============================================================================ */
export const HorizonReverseAuctionTab: React.FC<HorizonTabProps> = ({ state, busyKey, onApiCall }) => {
  // New Auction Form
  const [materialName, setMaterialName] = useState('');
  const [qty, setQty] = useState('2000');
  const [unit, setUnit] = useState('kg');
  const [ceilingPrice, setCeilingPrice] = useState('125000');

  // Inline Bid Form per Auction
  const [bidDrafts, setBidDrafts] = useState<
    Record<string, { supplierName: string; unitPriceVnd: string; leadTimeDays: string }>
  >({});

  const totalSavingsVnd = state.reverseAuctions.reduce((acc, a) => acc + a.savingsVsCeilingVnd, 0);
  const busyCreate = busyKey === '/api/nexo-horizon/auctions';

  return (
    <div className="space-y-5">
      {/* Header & Quick Launch Room */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Gavel className="w-3.5 h-3.5" />
              <span>LIVE SUPPLIER REVERSE AUCTION FLOOR</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Sàn Mua sắm Nội bộ &amp; Đấu giá Ngược Tự Chốt Giá Đáy
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mời nhiều nhà cung cấp cùng chào giá thấp hơn giá dẫn đầu theo thời gian thực để tối ưu giá vốn đầu vào và phát hành PO 1 chạm.
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2 text-right">
            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              Tổng tiết kiệm so với giá trần
            </div>
            <div className="text-base font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
              {fmtVnd(totalSavingsVnd)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={materialName}
            onChange={(e) => setMaterialName(e.target.value)}
            placeholder="Tên lô nguyên liệu / vật tư cần đấu giá ngược..."
            className="sm:col-span-5 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="Số lượng"
            className="sm:col-span-2 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="ĐVT"
            className="sm:col-span-1 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            value={ceilingPrice}
            onChange={(e) => setCeilingPrice(e.target.value)}
            placeholder="Giá trần / ĐV"
            className="sm:col-span-2 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="button"
            disabled={busyCreate || !materialName.trim()}
            onClick={async () => {
              const ok = await onApiCall(
                '/api/nexo-horizon/auctions',
                {
                  materialName,
                  qty: Number(qty) || 1000,
                  unit,
                  ceilingPriceVnd: Number(ceilingPrice) || 100_000,
                },
                'POST',
                'Đã mở phiên Đấu giá Ngược mới cho nhà cung cấp chào thầu!'
              );
              if (ok) setMaterialName('');
            }}
            className="sm:col-span-2 h-9 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {busyCreate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Mở Phiên</span>
          </button>
        </div>
      </div>

      {/* Live Auction Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.reverseAuctions.map((auc) => {
          const draft = bidDrafts[auc.id] || {
            supplierName: '',
            unitPriceVnd: String(Math.max(500, Math.round(auc.currentLowestBidVnd * 0.97))),
            leadTimeDays: '4',
          };
          const busyBid = busyKey === `/api/nexo-horizon/auctions/${auc.id}/bid`;
          const busyAward = busyKey === `/api/nexo-horizon/auctions/${auc.id}/award`;
          const dropPct =
            auc.ceilingPriceVnd > 0
              ? (((auc.ceilingPriceVnd - auc.currentLowestBidVnd) / auc.ceilingPriceVnd) * 100).toFixed(1)
              : '0';

          return (
            <div
              key={auc.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      <span className="font-extrabold text-amber-600 dark:text-amber-400">{auc.auctionCode}</span>
                      <span className="text-slate-400">· {auc.sku}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                        {auc.qty.toLocaleString('vi-VN')} {auc.unit}
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">{auc.materialName}</h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                      auc.status === 'awarded'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {auc.status === 'awarded' ? `Đã chốt ${auc.awardedPoCode}` : auc.endsAtLabel}
                  </span>
                </div>

                {/* Price Metrics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2.5">
                    <div className="text-[10px] text-slate-400">Giá trần mở phiên</div>
                    <div className="text-xs font-mono font-bold text-slate-500 line-through">
                      {fmtVnd(auc.ceilingPriceVnd)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 p-2.5">
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-300">Giá thấp nhất hiện tại</div>
                    <div className="text-xs font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                      {fmtVnd(auc.currentLowestBidVnd)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2.5">
                    <div className="text-[10px] text-slate-400">Giảm so với trần</div>
                    <div className="text-xs font-mono font-extrabold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-0.5">
                      <TrendingDown className="w-3 h-3" /> -{dropPct}%
                    </div>
                  </div>
                </div>

                {/* Bid Ladder */}
                <div className="space-y-1.5">
                  {auc.bids.map((b, i) => (
                    <div
                      key={b.id}
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        i === 0
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-slate-400">#{i + 1}</span>
                          <span className="truncate">{b.supplierName}</span>
                          <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                            OTIF {b.otifPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Giao {b.leadTimeDays} ngày · {b.note}
                        </div>
                      </div>
                      <div className="font-mono font-extrabold text-slate-900 dark:text-white shrink-0">
                        {fmtVnd(b.unitPriceVnd)}
                      </div>
                    </div>
                  ))}
                  {auc.bids.length === 0 && (
                    <div className="text-xs text-slate-400 italic py-2 text-center">
                      Chưa có nhà cung cấp nào bỏ giá. Hãy gửi giá chào đầu tiên bên dưới.
                    </div>
                  )}
                </div>

                {/* Live Competing Bid Input */}
                {auc.status === 'live' && (
                  <div className="grid grid-cols-12 gap-2 pt-1">
                    <input
                      type="text"
                      value={draft.supplierName}
                      onChange={(e) =>
                        setBidDrafts((prev) => ({
                          ...prev,
                          [auc.id]: { ...draft, supplierName: e.target.value },
                        }))
                      }
                      placeholder="Tên NCC chào giá thấp hơn..."
                      className="col-span-5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      value={draft.unitPriceVnd}
                      onChange={(e) =>
                        setBidDrafts((prev) => ({
                          ...prev,
                          [auc.id]: { ...draft, unitPriceVnd: e.target.value },
                        }))
                      }
                      placeholder="Đơn giá mới"
                      className="col-span-4 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={busyBid || !draft.supplierName.trim()}
                      onClick={async () => {
                        const ok = await onApiCall(
                          `/api/nexo-horizon/auctions/${auc.id}/bid`,
                          {
                            supplierName: draft.supplierName,
                            unitPriceVnd: Number(draft.unitPriceVnd) || 0,
                            leadTimeDays: Number(draft.leadTimeDays) || 4,
                          },
                          'POST',
                          `Đã ghi nhận giá chào đáy mới cho phiên ${auc.auctionCode}!`
                        );
                        if (ok) {
                          setBidDrafts((prev) => ({
                            ...prev,
                            [auc.id]: {
                              supplierName: '',
                              unitPriceVnd: String(Math.round((Number(draft.unitPriceVnd) || 1000) * 0.98)),
                              leadTimeDays: '4',
                            },
                          }));
                        }
                      }}
                      className="col-span-3 h-8 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      Bỏ giá thấp
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="text-xs text-slate-500">
                  Tiết kiệm lô này:{' '}
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    {fmtVnd(auc.savingsVsCeilingVnd)}
                  </strong>
                </div>
                {auc.status === 'live' ? (
                  <button
                    type="button"
                    disabled={busyAward || auc.bids.length === 0}
                    onClick={() =>
                      void onApiCall(
                        `/api/nexo-horizon/auctions/${auc.id}/award`,
                        {},
                        'POST',
                        `Đã chốt thầu giá đáy & phát hành PO tự động cho phiên ${auc.auctionCode}!`
                      )
                    }
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>Chốt Giá Đáy → Tạo PO</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Trúng thầu: {auc.awardedSupplier}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB H4: REALTIME INVESTOR & BANK AUDIT ROOM (PASSWORD-PROTECTED READ-ONLY)
 * ============================================================================ */
export const HorizonInvestorAuditTab: React.FC<HorizonTabProps> = ({
  state,
  busyKey,
  onApiCall,
  onPreviewInvestorRoom,
}) => {
  const [title, setTitle] = useState('Báo cáo Kiểm toán & Dòng tiền — Ngân hàng Đối tác Q1/2027');
  const [audienceType, setAudienceType] = useState<'shareholder' | 'bank_credit' | 'external_auditor'>('bank_credit');
  const [periodLabel, setPeriodLabel] = useState('Q1/2027 (Realtime)');
  const [passcode, setPasscode] = useState('NEXO2027');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nexoerp.asia';
  const copyShareUrl = (id: string, token: string) => {
    const url = `${origin}/?investor=${encodeURIComponent(token)}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiedId(id);
          setTimeout(() => setCopiedId(null), 2000);
        })
        .catch(() => {});
    }
  };

  const busyCreate = busyKey === '/api/nexo-horizon/investor-rooms';
  const busyMemo = busyKey === '/api/nexo-horizon/investor-rooms/generate-memo';
  const snap = state.investorSnapshot;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 6 cols: Create Password-Protected Read-Only Link + Manage Active Rooms */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              <Lock className="w-3.5 h-3.5" />
              <span>REALTIME INVESTOR &amp; BANK AUDIT ROOM</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Cấp Cổng Báo cáo Chỉ Đọc Có Mật khẩu (Cổ đông / Ngân hàng / Kiểm toán)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mật khẩu được băm bảo mật `scrypt` trên máy chủ. Đối tác chỉ xem được P&amp;L, dòng tiền, KPI tăng trưởng và nhật ký SHA-256 — không thể sửa dữ liệu.
            </p>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề phòng báo cáo..."
            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={audienceType}
              onChange={(e) =>
                setAudienceType(e.target.value as 'shareholder' | 'bank_credit' | 'external_auditor')
              }
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
            >
              <option value="shareholder">Cổ đông / Quỹ đầu tư</option>
              <option value="bank_credit">Thẩm định Ngân hàng</option>
              <option value="external_auditor">Kiểm toán Độc lập</option>
            </select>
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="Kỳ báo cáo"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
            />
            <input
              type="text"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Mật khẩu (>=6 ký tự)"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-mono"
            />
          </div>

          <button
            type="button"
            disabled={busyCreate || !title.trim() || passcode.trim().length < 6}
            onClick={() =>
              void onApiCall(
                '/api/nexo-horizon/investor-rooms',
                { title, audienceType, periodLabel, passcode },
                'POST',
                'Đã phát hành liên kết Phòng Báo cáo Nhà đầu tư có mật khẩu bảo vệ!'
              )
            }
            className="w-full h-10 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyCreate ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>Tạo Liên kết Phòng Báo cáo Có Mật khẩu</span>
          </button>
        </div>

        {/* Active Room Links */}
        <div className="space-y-3">
          {state.investorRooms.map((room) => (
            <div
              key={room.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    <span className="font-extrabold text-violet-600 dark:text-violet-400">{room.accessToken}</span>
                    <span className="text-slate-400">· {room.periodLabel}</span>
                    <span className="text-slate-400">· Lượt xem: {room.accessCount}</span>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">{room.title}</div>
                  <div className="text-[11px] text-slate-500">
                    Hết hạn: {room.expiresAt} · Tạo bởi {room.createdBy}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onApiCall(
                      `/api/nexo-horizon/investor-rooms/${room.id}/toggle`,
                      {},
                      'POST',
                      room.active ? 'Đã thu hồi liên kết báo cáo.' : 'Đã kích hoạt lại liên kết báo cáo.'
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                    room.active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {room.active ? 'Đang mở' : 'Đã thu hồi'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => copyShareUrl(room.id, room.accessToken)}
                  className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === room.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === room.id ? 'Đã chép link' : 'Chép Link chia sẻ'}</span>
                </button>
                {onPreviewInvestorRoom && room.active && (
                  <button
                    type="button"
                    onClick={() => onPreviewInvestorRoom(room.accessToken)}
                    className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-violet-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở Xem trước Cổng Cổ đông</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right 6 cols: Live Executive Snapshot & AI Boardroom Memo */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                LIVE AUDITED KPI SNAPSHOT · {snap.organizationName}
              </div>
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                Dữ liệu Trình bày trong Phòng Nhà đầu tư
              </h4>
            </div>
            <button
              type="button"
              disabled={busyMemo}
              onClick={() =>
                void onApiCall(
                  '/api/nexo-horizon/investor-rooms/generate-memo',
                  {},
                  'POST',
                  'AI CFO đã cập nhật bản tóm tắt điều hành cổ đông mới nhất!'
                )
              }
              className="h-8 px-3 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {busyMemo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>AI Viết Memo CFO</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-400">Doanh thu tháng</div>
              <div className="text-sm font-mono font-extrabold text-slate-900 dark:text-white">
                {(snap.kpis.monthlyRevenueVnd / 1e9).toFixed(2)} tỷ
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-400">Biên EBITDA</div>
              <div className="text-sm font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                {snap.kpis.ebitdaMarginPct}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-400">Cash Runway</div>
              <div className="text-sm font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                {snap.kpis.cashRunwayMonths} tháng
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-400">Tăng trưởng YoY</div>
              <div className="text-sm font-mono font-extrabold text-violet-600 dark:text-violet-400">
                +{snap.kpis.yoyGrowthPct}%
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950 text-slate-200 p-4 space-y-1.5 border border-slate-800">
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
              EXECUTIVE BOARDROOM MEMO (READ-ONLY)
            </div>
            <p className="text-xs leading-relaxed">{snap.boardroomMemo}</p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Nhật ký Kiểm toán Toàn vẹn SHA-256</span>
            </div>
            {snap.auditTrail.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2 text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                    {item.module} · {item.actor}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">SHA256:{item.sha256.slice(0, 12)}</span>
                </div>
                <div className="text-slate-700 dark:text-slate-300">{item.event}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
