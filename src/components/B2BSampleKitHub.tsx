import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Coffee, Package, Send, Sparkles, TrendingUp, Truck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface SampleRequest {
  id: number;
  sample_code: string;
  cafe_name: string;
  contact_name: string;
  phone: string;
  email: string;
  city: string;
  daily_cups: number;
  machine_type: string;
  selected_samples_json: string;
  stage: string;
  tracking_code: string;
  tasting_feedback: string;
  converted_proposal_code: string;
  created_at: string;
}

const SAMPLE_CATALOG = [
  { id: 'cd-was', label: 'Cầu Đất Arabica Washed (100g)', note: 'Medium · Hoa trắng, cam ngọt · Espresso / Filter' },
  { id: 'esp-70', label: 'Espresso House 70A/30R (100g)', note: 'Medium-Dark · Caramel, hạt dẻ · Pha máy & sữa' },
  { id: 'rb-hon', label: 'Fine Robusta Honey Đắk Lắk (100g)', note: 'Medium-Dark · Socola đen, crema dày · Cà phê sữa đá' },
  { id: 'phin-sg', label: 'Phin Signature Đậm Đà (100g)', note: 'Dark · Đậm gu Việt truyền thống · Pha phin lớn' },
  { id: 'cb-cit', label: 'Cold Brew Citrus Blend (100g)', note: 'Light-Medium · Cam quýt, trà đen · Ủ lạnh 16h' },
];

const STAGES: { id: string; labelVi: string; labelEn: string }[] = [
  { id: 'requested', labelVi: 'Mới yêu cầu', labelEn: 'Requested' },
  { id: 'packed', labelVi: 'Đã đóng mẫu', labelEn: 'Packed' },
  { id: 'shipped', labelVi: 'Đang giao mẫu', labelEn: 'Shipped' },
  { id: 'cupped_feedback', labelVi: 'Đã thử nếm / Feedback', labelEn: 'Cupped Feedback' },
  { id: 'converted_deal', labelVi: 'Đã chốt đơn / Báo giá', labelEn: 'Converted Deal' },
];

export const B2BSampleKitHub: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { t, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();
  const navigate = useNavigate();

  const [samples, setSamples] = useState<SampleRequest[]>([]);
  const [selectedPacks, setSelectedPacks] = useState<string[]>([
    SAMPLE_CATALOG[0].label,
    SAMPLE_CATALOG[1].label,
    SAMPLE_CATALOG[2].label,
  ]);
  const [cafeName, setCafeName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [dailyCups, setDailyCups] = useState(150);
  const [machineType, setMachineType] = useState('Espresso 2 Group');
  const [submittedCode, setSubmittedCode] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<number, string>>({});
  const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});

  const loadSamples = async () => {
    const res = await apiFetch('/api/specialty/samples');
    if (res.ok) {
      const d = await res.json();
      setSamples(Array.isArray(d.samples) ? d.samples : []);
    }
  };

  useEffect(() => {
    void loadSamples();
  }, []);

  const kpis = useMemo(() => {
    const total = samples.length;
    const converted = samples.filter((s) => s.stage === 'converted_deal').length;
    const cupped = samples.filter((s) => s.stage === 'cupped_feedback' || s.stage === 'converted_deal').length;
    const rate = total > 0 ? Math.round((converted / total) * 100) : 0;
    return { total, converted, cupped, rate };
  }, [samples]);

  const togglePack = (label: string) => {
    setSelectedPacks((prev) => {
      if (prev.includes(label)) return prev.length > 1 ? prev.filter((x) => x !== label) : prev;
      if (prev.length >= 5) {
        showToast(t('Tối đa 5 gói mẫu thử cho mỗi bộ kit.', 'Maximum 5 sample packs per kit.'));
        return prev;
      }
      return [...prev, label];
    });
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cafeName.trim() || !contactName.trim() || !phone.trim()) {
      showToast(t('Vui lòng nhập đầy đủ tên quán, người liên hệ và SĐT.', 'Please fill cafe name, contact, and phone.'));
      return;
    }
    const res = await apiFetch('/api/specialty/samples', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cafe_name: cafeName.trim(),
        contact_name: contactName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        city: city.trim(),
        daily_cups: dailyCups,
        machine_type: machineType.trim(),
        selected_samples: selectedPacks,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setSubmittedCode(d.sample.sample_code);
      setCafeName('');
      setContactName('');
      setPhone('');
      setEmail('');
      showToast(t(`Đã ghi nhận yêu cầu Bộ Mẫu Thử ${d.sample.sample_code}!`, `Sample Kit request ${d.sample.sample_code} submitted!`));
      void loadSamples();
    }
  };

  const handleUpdateStage = async (sample: SampleRequest, nextStage: string) => {
    const res = await apiFetch(`/api/specialty/samples/${sample.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stage: nextStage,
        tracking_code: trackingDrafts[sample.id] ?? sample.tracking_code,
        tasting_feedback: feedbackDrafts[sample.id] ?? sample.tasting_feedback,
      }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật trạng thái mẫu thử ${sample.sample_code}.`, `Updated sample ${sample.sample_code}.`));
      void loadSamples();
    }
  };

  const handleConvertToProposal = (sample: SampleRequest) => {
    const monthlyKg = Math.max(20, Math.round((sample.daily_cups * 18 * 30) / 1000));
    try {
      window.sessionStorage.setItem(
        'roar_proposal_prefill',
        JSON.stringify({
          title: `Báo Giá Cung Ứng Hạt Cà Phê Sỉ — ${sample.cafe_name}`,
          clientCompany: sample.cafe_name,
          clientName: sample.contact_name,
          clientEmail: sample.email,
          clientPhone: sample.phone,
          notes: `Chuyển đổi từ bộ mẫu thử ${sample.sample_code} (${sample.machine_type}, ~${sample.daily_cups} ly/ngày). Phản hồi thử nếm: ${sample.tasting_feedback || 'Đạt chuẩn gu quán.'}`,
          items: [
            {
              sku: 'ROAR-B2B-ESP',
              name: `Hạt Rang Sỉ Theo Gu Đã Thử (${sample.sample_code})`,
              unit: 'Kg',
              qty: monthlyKg,
              unitPriceVnd: 245000,
            },
          ],
        })
      );
    } catch {
      // ignore
    }
    void handleUpdateStage(sample, 'converted_deal');
    navigate(localePath('/bao-gia-dien-tu'));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              B2B ROAST SAMPLE KIT & CONVERSION PIPELINE
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {adminMode
              ? t('Quản Lý Bộ Mẫu Thử Quán & Đo Tỷ Lệ Chốt Hợp Đồng Sỉ', 'B2B Sample Kit CRM & Conversion Pipeline')
              : t('Đăng Ký Bộ Mẫu Thử Rang Xay Miễn Phí Cho Chủ Quán (3–5 Dòng 100g)', 'Request Free B2B Roast Sample Kit (3–5 x 100g)')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Chọn tối đa 5 dòng hạt rang mẫu để test trực tiếp trên máy pha của quán. Đội ngũ Q-Grader ROAR hỗ trợ dial-in & tinh chỉnh tỷ lệ phối trộn riêng cho quán của bạn.',
              'Pick up to 5 x 100g roast profiles to dial in directly on your cafe espresso machine, backed by ROAR Q-Grader consultation.'
            )}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 shrink-0 text-center">
          <div className="px-4 py-2.5 rounded-xl bg-black/25 border border-white/15">
            <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('BỘ MẪU ĐÃ GỬI', 'SAMPLE KITS')}</p>
            <p className="text-2xl font-bold font-mono">{kpis.total}</p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-black/25 border border-[#C6A667]/40">
            <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('TỶ LỆ CHỐT ĐƠN', 'CONVERSION')}</p>
            <p className="text-2xl font-bold font-mono text-emerald-300">{kpis.rate}%</p>
          </div>
        </div>
      </div>

      {/* Public Request Form */}
      {!adminMode && (
        <form
          onSubmit={handleSubmitRequest}
          className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-5 text-xs"
        >
          <div className="space-y-2">
            <p className="text-sm font-bold flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t(`1. Chọn 3–5 Dòng Hạt Mẫu Thử (${selectedPacks.length}/5 đã chọn)`, `1. Pick 3–5 Sample Roasts (${selectedPacks.length}/5 selected)`)}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {SAMPLE_CATALOG.map((item) => {
                const active = selectedPacks.includes(item.label);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePack(item.label)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                        : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
                    }`}
                  >
                    <p className="font-bold flex items-center justify-between gap-2">
                      <span>{item.label}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                    </p>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">{item.note}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
            <input type="text" required value={cafeName} onChange={(e) => setCafeName(e.target.value)} placeholder={t('Tên Quán / Chuỗi Cà Phê *', 'Cafe / Brand Name *')} className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={t('Họ tên chủ quán / Barista trưởng *', 'Contact Name *')} className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('Số điện thoại nhận mẫu *', 'Phone Number *')} className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder={t('Tỉnh / Thành phố', 'City / Province')} className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" value={machineType} onChange={(e) => setMachineType(e.target.value)} placeholder={t('Máy pha đang dùng (VD: Casadio 1G, Phin...)', 'Machine / Brew Gear')} className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]">
              <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65 whitespace-nowrap">{t('Sản lượng:', 'Daily cups:')}</span>
              <input type="number" min={10} value={dailyCups} onChange={(e) => setDailyCups(Math.max(10, Number(e.target.value) || 50))} className="w-full bg-transparent font-mono font-bold text-right focus:outline-none" />
              <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('ly/ngày', 'cups/d')}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {submittedCode ? (
              <p className="text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t(`Đã tạo mã mẫu thử ${submittedCode}! Xưởng sẽ rang & gửi trong 24h.`, `Sample Kit ${submittedCode} queued for dispatch!`)}</span>
              </p>
            ) : (
              <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Đóng gói van 1 chiều 100g/túi, đính kèm phiếu thông số chiết xuất & mã QR tra cứu COA.', 'Packed in 100g degassing valve bags with brew dial-in cards & COA QR.')}
              </p>
            )}
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Send className="w-3.5 h-3.5 text-[#E6C987]" />
              <span>{t('Gửi Yêu Cầu Bộ Mẫu Thử', 'Request Sample Kit')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Pipeline Board (visible in Admin Mode & Live Status Tracking for Public) */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Hồ Sơ Theo Dõi Bộ Mẫu Thử & Chuyển Đổi Đơn Sỉ', 'Live Sample Kit Tracking & Conversion Pipeline')}</span>
          </h3>
          <span className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {kpis.cupped}/{kpis.total} {t('đã thử nếm', 'cupped')}
          </span>
        </div>

        <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
          {samples.map((s) => {
            const packs: string[] = (() => {
              try {
                return JSON.parse(s.selected_samples_json || '[]');
              } catch {
                return [];
              }
            })();
            return (
              <div key={s.id} className="p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#E6C987]">{s.sample_code}</span>
                      <span className="font-bold text-sm">{s.cafe_name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#E6C987]">
                        {STAGES.find((st) => st.id === s.stage)?.labelVi || s.stage}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      {s.contact_name} · {s.phone} · {s.city} · {s.machine_type} (~{s.daily_cups} ly/ngày)
                    </p>
                  </div>
                  {s.tracking_code && (
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] inline-flex items-center gap-1 self-start">
                      <Truck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> {s.tracking_code}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {packs.map((p) => (
                    <span key={p} className="px-2 py-0.5 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[11px] inline-flex items-center gap-1">
                      <Package className="w-3 h-3 text-[#C6A667]" /> {p}
                    </span>
                  ))}
                </div>

                {s.tasting_feedback && !adminMode && (
                  <p className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px]">
                    <strong>{t('Phản hồi thử nếm:', 'Cupping Feedback:')}</strong> {s.tasting_feedback}
                  </p>
                )}

                {adminMode && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/10">
                    <input
                      type="text"
                      value={trackingDrafts[s.id] ?? s.tracking_code}
                      onChange={(e) => setTrackingDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder={t('Mã vận đơn (GHN/GHTK)...', 'Tracking code...')}
                      className="md:col-span-3 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                    />
                    <input
                      type="text"
                      value={feedbackDrafts[s.id] ?? s.tasting_feedback}
                      onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder={t('Ghi nhận phản hồi thử nếm từ quán...', 'Record cafe cupping feedback...')}
                      className="md:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                    />
                    <select
                      value={s.stage}
                      onChange={(e) => void handleUpdateStage(s, e.target.value)}
                      className="md:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold"
                    >
                      {STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {t(st.labelVi, st.labelEn)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleConvertToProposal(s)}
                      className="md:col-span-3 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b89552] text-[#111111] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Chuyển sang Báo giá E-Sign', 'Convert to E-Sign Quote')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
