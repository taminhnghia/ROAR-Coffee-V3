import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Check,
  Coffee,
  Copy,
  Download,
  Gauge,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { ContextualBeanBridgeBar } from '../components/ContextualBeanBridgeBar';

/* =========================================================================
 * 1. GRIND & DIAL-IN TROUBLESHOOTER (/chuan-hoa-chiet-xuat)
 * ========================================================================= */

type BrewerKey = 'phin' | 'espresso' | 'v60' | 'coldbrew' | 'moka';
type GrinderKey = 'hand_burr' | 'electric_cafe' | 'preground';
type SymptomKey =
  | 'too_sour'
  | 'too_bitter'
  | 'too_fast'
  | 'too_slow'
  | 'flat_crema'
  | 'boost_sweet';

interface BrewerSpec {
  id: BrewerKey;
  labelVi: string;
  labelEn: string;
  baseMicron: [number, number];
  handClicks: string;
  tempC: string;
  ratio: string;
  brewTime: string;
  recSlug: string;
  recNameVi: string;
  recNameEn: string;
}

const BREWER_SPECS: BrewerSpec[] = [
  {
    id: 'phin',
    labelVi: 'Phin Nhôm / Inox Việt Nam',
    labelEn: 'Vietnamese Phin Filter',
    baseMicron: [650, 820],
    handClicks: '20 – 24 clicks (Timemore C3 / Comandante)',
    tempC: '92 – 95°C',
    ratio: '25g cà phê : 80–90ml nước',
    brewTime: '4 phút 30s – 5 phút 30s',
    recSlug: 'robusta-house-blend',
    recNameVi: 'ROAR Robusta House Blend (Rang mộc đậm gu)',
    recNameEn: 'ROAR Robusta House Blend (Bold Pure Roast)',
  },
  {
    id: 'espresso',
    labelVi: 'Espresso Máy Gia Đình / Quán',
    labelEn: '9-Bar Espresso Machine',
    baseMicron: [220, 320],
    handClicks: '7 – 10 clicks (Cối mịn Espresso)',
    tempC: '92 – 93.5°C',
    ratio: '18g in → 36–40g out (1:2 – 1:2.2)',
    brewTime: '26 – 31 giây',
    recSlug: 'espresso-house-blend',
    recNameVi: 'ROAR Espresso Crema Blend',
    recNameEn: 'ROAR Espresso Crema Blend',
  },
  {
    id: 'v60',
    labelVi: 'Pour-Over V60 / Kalita',
    labelEn: 'V60 / Filter Pour-Over',
    baseMicron: [580, 760],
    handClicks: '18 – 23 clicks',
    tempC: '90 – 93°C',
    ratio: '15g cà phê : 240ml nước (1:16)',
    brewTime: '2 phút 25s – 2 phút 50s',
    recSlug: 'arabica-selection',
    recNameVi: 'ROAR Arabica Cầu Đất Washed / Honey',
    recNameEn: 'ROAR Cau Dat Arabica Washed / Honey',
  },
  {
    id: 'coldbrew',
    labelVi: 'Ủ Lạnh Cold Brew',
    labelEn: 'Cold Brew Immersion',
    baseMicron: [950, 1250],
    handClicks: '28 – 34 clicks (Thô như muối biển)',
    tempC: '4 – 12°C (nước lọc mát)',
    ratio: '80g cà phê : 800ml nước (1:10)',
    brewTime: '14 – 18 giờ trong tủ mát',
    recSlug: 'arabica-selection',
    recNameVi: 'ROAR Fine Robusta Honey / Arabica Cầu Đất',
    recNameEn: 'ROAR Fine Robusta Honey / Cau Dat Arabica',
  },
  {
    id: 'moka',
    labelVi: 'Ấm Moka Pot',
    labelEn: 'Stovetop Moka Pot',
    baseMicron: [380, 500],
    handClicks: '13 – 16 clicks (Mịn vừa)',
    tempC: 'Đổ sẵn nước nóng 85°C vào bầu dưới',
    ratio: '18g đầy giỏ (không nén chặt) : 150ml nước',
    brewTime: '1 phút 45s – 2 phút 15s (lửa nhỏ)',
    recSlug: 'robusta-house-blend',
    recNameVi: 'ROAR Rang Xay Hài Hòa / Robusta Honey',
    recNameEn: 'ROAR Balanced Blend / Robusta Honey',
  },
];

const SYMPTOMS: Array<{
  id: SymptomKey;
  labelVi: string;
  labelEn: string;
  causeVi: string;
  causeEn: string;
  grindShift: number; // negative = finer, positive = coarser
  clickHintVi: string;
  clickHintEn: string;
  tempTipVi: string;
  tempTipEn: string;
  ratioTipVi: string;
  ratioTipEn: string;
  timeTipVi: string;
  timeTipEn: string;
}> = [
  {
    id: 'too_sour',
    labelVi: 'Vị quá chua gắt, nhạt hậu',
    labelEn: 'Sharp sour / hollow finish',
    causeVi: 'Chiết xuất thiếu (Under-extraction): nước đi qua bột quá nhanh hoặc nhiệt nước thấp nên chỉ kịp hòa tan axit chua.',
    causeEn: 'Under-extraction: water passed too quickly or brew temperature was too low.',
    grindShift: -90,
    clickHintVi: 'Xay MỊN HƠN 2 – 3 nấc (giảm ~80–100 µm)',
    clickHintEn: 'Grind FINER by 2–3 clicks (~80–100 µm finer)',
    tempTipVi: 'Tăng nhiệt nước thêm +2°C (đạt 93–95°C) và tráng nóng dụng cụ trước khi pha.',
    tempTipEn: 'Raise water temp +2°C (to 93–95°C) and preheat your brewer.',
    ratioTipVi: 'Tăng thêm 10% lượng nước chiết xuất (hoặc kéo yield dài thêm 3–5g với Espresso).',
    ratioTipEn: 'Extend yield by ~10% water (or +3–5g out for Espresso).',
    timeTipVi: 'Ủ bloom kỹ 40–45 giây cho bột nở đều trước khi rót chính.',
    timeTipEn: 'Bloom thoroughly for 40–45 seconds before main pour.',
  },
  {
    id: 'too_bitter',
    labelVi: 'Vị quá đắng khét, chát khô cổ',
    labelEn: 'Harsh bitter / dry astringency',
    causeVi: 'Chiết xuất quá mức (Over-extraction): bột quá mịn, nước sôi 100°C làm cháy chiết xuất hoặc ngâm quá lâu.',
    causeEn: 'Over-extraction: grounds too fine, boiling water scorched the bed, or contact time too long.',
    grindShift: 100,
    clickHintVi: 'Xay THÔ HƠN 2 – 4 nấc (tăng ~90–120 µm)',
    clickHintEn: 'Grind COARSER by 2–4 clicks (~90–120 µm coarser)',
    tempTipVi: 'Hạ nhiệt nước xuống 89–91°C (chờ ấm sôi nguội 45 giây rồi mới rót).',
    tempTipEn: 'Drop water temp to 89–91°C (let kettle rest 45s off boil).',
    ratioTipVi: 'Rút ngắn lượng nước rót cuối để tránh kéo theo phần vị chát tannin cuối dòng.',
    ratioTipEn: 'Shorten final pour slightly to avoid late astringent tannins.',
    timeTipVi: 'Tránh khuấy mạnh hoặc ấn nắp gài phin quá chặt làm nghẹt dòng chảy.',
    timeTipEn: 'Avoid aggressive agitation or overly tight tamping/pressing.',
  },
  {
    id: 'too_fast',
    labelVi: 'Chảy ào ạt quá nhanh, nước loãng',
    labelEn: 'Flows too fast / watery cup',
    causeVi: 'Cỡ xay quá thô, lượng bột ít hoặc bị rãnh nước (channeling) do san mặt bột chưa phẳng.',
    causeEn: 'Grind too coarse, under-dosed bed, or water channeling through uneven grounds.',
    grindShift: -120,
    clickHintVi: 'Xay MỊN HƠN 3 – 4 nấc ngay lập tức',
    clickHintEn: 'Grind FINER by 3–4 clicks immediately',
    tempTipVi: 'Giữ chuẩn 92–94°C, rót chậm theo vòng xoắn ốc từ tâm ra ngoài.',
    tempTipEn: 'Hold 92–94°C and pour slowly in concentric spirals.',
    ratioTipVi: 'Tăng lượng cà phê lên +2g (hoặc giảm 10% nước) để tăng độ sánh body.',
    ratioTipEn: 'Increase coffee dose by +2g (or reduce water 10%) for thicker body.',
    timeTipVi: 'Lắc nhẹ làm phẳng mặt bột trước khi nén/đặt nắp gài để chống rãnh nước.',
    timeTipEn: 'Level the coffee bed before pressing/tamping to eliminate channeling.',
  },
  {
    id: 'too_slow',
    labelVi: 'Nghẹt dòng / nhỏ giọt quá chậm',
    labelEn: 'Choked flow / stalled drawdown',
    causeVi: 'Bột quá mịn nhiều hạt cám (fines) bít lỗ lọc hoặc lực nén/gài nắp quá mạnh.',
    causeEn: 'Too many fine particles clogging filter holes or excessive tamping pressure.',
    grindShift: 130,
    clickHintVi: 'Xay THÔ HƠN 3 – 5 nấc (giảm hạt mịn bít lỗ)',
    clickHintEn: 'Grind COARSER by 3–5 clicks to reduce fines clogging',
    tempTipVi: 'Giữ nhiệt 92°C, không rót mạnh tay gây xáo trộn bột cám xuống đáy lọc.',
    tempTipEn: 'Hold 92°C and pour gently so fines do not migrate to the filter.',
    ratioTipVi: 'Giảm 1–2g bột nếu phin/rổ lọc đang bị nén quá đầy.',
    ratioTipEn: 'Reduce dose by 1–2g if basket/phin is overfilled.',
    timeTipVi: 'Với phin: đặt nắp gài vừa chạm mặt bột, không xoay ép mạnh.',
    timeTipEn: 'For Phin: rest the gravity press gently without twisting hard.',
  },
  {
    id: 'flat_crema',
    labelVi: 'Ít lớp Crema, mùi thơm mờ nhạt',
    labelEn: 'Thin crema / muted aroma',
    causeVi: 'Hạt đã xay sẵn lâu ngày mất khí CO₂, hoặc tỷ lệ nước quá loãng so với lượng cà phê.',
    causeEn: 'Stale pre-ground coffee with depleted CO₂, or overly diluted brew ratio.',
    grindShift: -50,
    clickHintVi: 'Xay MỊN HƠN 1 – 2 nấc và ưu tiên xay ngay trước khi pha',
    clickHintEn: 'Grind 1–2 clicks FINER and grind fresh right before brewing',
    tempTipVi: 'Đảm bảo nước đủ nóng 93°C để giải phóng trọn vẹn tinh dầu thơm.',
    tempTipEn: 'Use 93°C water to unlock full aromatic oils.',
    ratioTipVi: 'Dùng hạt mới rang trong vòng 5–25 ngày (tăng 15–20% Robusta Honey nếu muốn crema dày).',
    ratioTipEn: 'Use beans roasted within 5–25 days (add 15–20% Robusta Honey for richer crema).',
    timeTipVi: 'Bảo quản túi van 1 chiều kín khí, tránh ánh nắng & độ ẩm cao.',
    timeTipEn: 'Store in sealed one-way valve bags away from heat and moisture.',
  },
  {
    id: 'boost_sweet',
    labelVi: 'Vị tạm ổn — muốn tăng hậu ngọt & mượt',
    labelEn: 'Decent cup — want sweeter & smoother finish',
    causeVi: 'Chỉ cần tinh chỉnh nhẹ nhiệt độ & nước pha (TDS nước 70–120 ppm) để mở khóa vị ngọt tự nhiên.',
    causeEn: 'Fine-tuning bloom water, mineral balance (70–120 ppm), and temperature unlocks natural sweetness.',
    grindShift: -25,
    clickHintVi: 'Tinh chỉnh MỊN HƠN 1 nấc nhỏ (tăng độ đầy vị)',
    clickHintEn: 'Nudge 1 micro-click FINER for fuller sweetness',
    tempTipVi: 'Dùng nước lọc sạch (không dùng nước máy nhiều clo hay nước cất 0 khoáng) ở 91–92°C.',
    tempTipEn: 'Use clean filtered water (70–120 ppm minerals) at 91–92°C.',
    ratioTipVi: 'Chia thành 2–3 lần rót đều thay vì đổ 1 lần duy nhất.',
    ratioTipEn: 'Split into 2–3 controlled pours instead of one single dump.',
    timeTipVi: 'Chờ ly cà phê nguội nhẹ xuống ~60–65°C — vị ngọt caramel & trái chín sẽ bung rõ nhất!',
    timeTipEn: 'Let cup cool slightly to 60–65°C where natural caramel sweetness peaks.',
  },
];

export const GrindDialInTroubleshooterPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();
  const vi = lang === 'vi';

  const [brewer, setBrewer] = useState<BrewerKey>('phin');
  const [grinder, setGrinder] = useState<GrinderKey>('hand_burr');
  const [symptom, setSymptom] = useState<SymptomKey>('too_sour');
  const [copied, setCopied] = useState(false);

  const spec = useMemo(() => BREWER_SPECS.find((b) => b.id === brewer) || BREWER_SPECS[0], [brewer]);
  const issue = useMemo(() => SYMPTOMS.find((s) => s.id === symptom) || SYMPTOMS[0], [symptom]);

  const calibratedMicron = useMemo(() => {
    const minM = Math.max(180, spec.baseMicron[0] + issue.grindShift);
    const maxM = Math.max(minM + 80, spec.baseMicron[1] + issue.grindShift);
    const mid = Math.round((minM + maxM) / 2);
    // Normalized 0..100 scale from 180um (extra fine) to 1350um (extra coarse)
    const pct = Math.min(96, Math.max(4, ((mid - 180) / (1350 - 180)) * 100));
    return { minM, maxM, mid, pct };
  }, [spec, issue]);

  const grinderNote = useMemo(() => {
    if (grinder === 'hand_burr') return spec.handClicks;
    if (grinder === 'electric_cafe') {
      return vi
        ? 'Máy xay đĩa phẳng / nón quán: xoay vòng chỉnh cỡ 0.3 – 0.5 vạch, xả 5g bột cũ trước khi test shot mới.'
        : 'Commercial flat/conical burr grinder: adjust dial 0.3–0.5 steps and purge 5g before tasting.';
    }
    return vi
      ? 'Đang dùng bột xay sẵn: ưu tiên điều chỉnh nhiệt nước (+2°C / -2°C), lượng bột (±2g) và lực nén nắp gài.'
      : 'Using pre-ground coffee: prioritize adjusting water temp (±2°C), dose (±2g), and press pressure.';
  }, [grinder, spec, vi]);

  const handleCopyCard = () => {
    const text = [
      `[ROAR DIAL-IN RECIPE · ${vi ? spec.labelVi : spec.labelEn}]`,
      `Vấn đề: ${vi ? issue.labelVi : issue.labelEn}`,
      `1. Cỡ xay chuẩn đích: ${calibratedMicron.minM}–${calibratedMicron.maxM} µm (${vi ? issue.clickHintVi : issue.clickHintEn})`,
      `2. Nhiệt độ nước: ${spec.tempC} — ${vi ? issue.tempTipVi : issue.tempTipEn}`,
      `3. Tỷ lệ chuẩn: ${spec.ratio} — ${vi ? issue.ratioTipVi : issue.ratioTipEn}`,
      `4. Thời gian & Kỹ thuật: ${spec.brewTime} — ${vi ? issue.timeTipVi : issue.timeTipEn}`,
      `Gợi ý hạt ROAR: ${vi ? spec.recNameVi : spec.recNameEn}`,
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    showToast(t('Đã sao chép công thức chuẩn hóa chiết xuất!', 'Dial-in recipe copied!'));
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#0F261C] via-[#0A1A13] to-[#06100C] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#C6A667] uppercase tracking-wider flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              <span>{t('GRIND & DIAL-IN TROUBLESHOOTER · CHUẨN HÓA CHIẾT XUẤT', 'GRIND & DIAL-IN TROUBLESHOOTER')}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {t('Tính Cỡ Xay & Chẩn Đoán Lỗi Chiết Xuất Tức Thì', 'Grind Size & Extraction Dial-In Troubleshooter')}
            </h1>
            <p className="text-sm text-white/75">
              {t(
                'Chọn dụng cụ pha và triệu chứng ly cà phê vừa nếm — hệ thống chỉ rõ hướng xoay cỡ xay (µm & số click), nhiệt độ nước và tỷ lệ gram chuẩn cho ly tiếp theo.',
                'Pick your brewer and taste symptom to get exact micron range, click shifts, water temperature, and ratio fixes for your next cup.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCard}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? t('Đã sao chép!', 'Copied!') : t('Chép Phiếu Chỉnh Pha', 'Copy Dial-In Card')}</span>
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Inputs */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('1. Dụng cụ pha bạn đang dùng', '1. Select Your Brewer')}</span>
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {BREWER_SPECS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrewer(b.id)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                    brewer === b.id
                      ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                      : 'border-[#202020]/12 dark:border-white/10 hover:border-[#00552B]/50'
                  }`}
                >
                  <span className="text-xs font-bold">{vi ? b.labelVi : b.labelEn}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    {b.baseMicron[0]}–{b.baseMicron[1]} µm
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('2. Loại cối xay hiện có', '2. Your Grinder Setup')}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'hand_burr' as const, vi: 'Cối xay tay', en: 'Hand Grinder' },
                { id: 'electric_cafe' as const, vi: 'Máy xay điện', en: 'Electric Burr' },
                { id: 'preground' as const, vi: 'Bột xay sẵn', en: 'Pre-Ground' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGrinder(g.id)}
                  className={`rounded-xl border py-2 px-3 text-xs font-bold cursor-pointer transition ${
                    grinder === g.id
                      ? 'border-[#00552B] bg-[#00552B] text-white'
                      : 'border-[#202020]/12 dark:border-white/10'
                  }`}
                >
                  {vi ? g.vi : g.en}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('3. Cảm nhận ly cà phê vừa pha', '3. Taste / Flow Symptom')}</span>
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {SYMPTOMS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSymptom(s.id)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition ${
                    symptom === s.id
                      ? 'border-[#00552B] bg-[#00552B] text-white'
                      : 'border-[#202020]/12 dark:border-white/10 hover:border-[#00552B]/40'
                  }`}
                >
                  {vi ? s.labelVi : s.labelEn}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: Live Diagnosis & Calibration Dashboard */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('KẾT QUẢ CHẨN ĐOÁN CHIẾT XUẤT', 'EXTRACTION DIAGNOSIS')}
                </p>
                <h2 className="font-serif text-2xl font-bold mt-0.5">{vi ? issue.labelVi : issue.labelEn}</h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">{t('Đích cỡ xay đề xuất', 'Target Grind')}</div>
                <div className="text-xl font-extrabold text-[#00552B] dark:text-[#C6A667]">
                  {calibratedMicron.minM}–{calibratedMicron.maxM} µm
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-4">
              <strong>{t('Nguyên nhân chính:', 'Root Cause:')}</strong> {vi ? issue.causeVi : issue.causeEn}
            </p>

            {/* Visual Micron Scale Gauge */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px] font-mono text-[#202020]/60 dark:text-[#F4F1EA]/60">
                <span>200 µm · Espresso Mịn</span>
                <span>650 µm · V60 / Phin</span>
                <span>1200 µm · Cold Brew Thô</span>
              </div>
              <div className="relative h-4 rounded-full bg-gradient-to-r from-[#003D25] via-[#C6A667] to-[#78350F] overflow-visible">
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-[#00552B] shadow-md transition-all duration-200"
                  style={{ left: `${calibratedMicron.pct}%` }}
                />
              </div>
              <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                → {vi ? issue.clickHintVi : issue.clickHintEn} · <span className="font-normal text-[#202020]/70 dark:text-[#F4F1EA]/70">{grinderNote}</span>
              </div>
            </div>

            {/* 4-Point Parameter Adjustments */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              {[
                {
                  title: t('1. Cỡ xay & Cối xay', '1. Grind Calibration'),
                  base: `${calibratedMicron.minM}–${calibratedMicron.maxM} µm`,
                  tip: vi ? issue.clickHintVi : issue.clickHintEn,
                },
                {
                  title: t('2. Nhiệt độ nước chuẩn', '2. Water Temperature'),
                  base: spec.tempC,
                  tip: vi ? issue.tempTipVi : issue.tempTipEn,
                },
                {
                  title: t('3. Tỷ lệ Cà phê : Nước', '3. Brew Ratio'),
                  base: spec.ratio,
                  tip: vi ? issue.ratioTipVi : issue.ratioTipEn,
                },
                {
                  title: t('4. Thời gian & Kỹ thuật rót', '4. Time & Technique'),
                  base: spec.brewTime,
                  tip: vi ? issue.timeTipVi : issue.timeTipEn,
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#0D1511] p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-semibold text-[#202020]/60 dark:text-[#F4F1EA]/60">{card.title}</div>
                  <div className="text-sm font-bold font-mono text-[#00552B] dark:text-[#C6A667]">{card.base}</div>
                  <p className="text-xs leading-relaxed text-[#202020]/80 dark:text-[#F4F1EA]/80">{card.tip}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Matched ROAR Bean CTA */}
          <div className="rounded-2xl bg-[#003D25] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono text-[#C6A667] uppercase tracking-wider">
                {t('GỢI Ý HẠT RANG MỘC HỢP DỤNG CỤ NÀY', 'RECOMMENDED ROAR ROAST FOR THIS BREWER')}
              </p>
              <h3 className="text-base font-bold">{vi ? spec.recNameVi : spec.recNameEn}</h3>
              <p className="text-xs text-white/75">
                {t(
                  'ROAR hỗ trợ xay chuẩn cỡ theo đúng dụng cụ bạn chọn trước khi đóng van 1 chiều.',
                  'ROAR grinds fresh to match your exact brewer right before sealing.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                to={localePath(`/product/${spec.recSlug}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs whitespace-nowrap"
              >
                <span>{t('Xem dòng hạt này', 'View Coffee')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to={localePath('/nhat-ky-pha-che')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-xs whitespace-nowrap"
              >
                <span>{t('Lưu vào Sổ Pha Chế', 'Log in Brew Journal')}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <ContextualBeanBridgeBar
        titleVi={`Top 3 Dòng Hạt ROAR Tối Ưu Cho ${spec.labelVi}`}
        titleEn={`Top 3 ROAR Roasts Matched For ${spec.labelEn}`}
        subtitleVi={`Rang mộc chuẩn dải ${spec.baseMicron[0]}–${spec.baseMicron[1]}µm — dễ chỉnh chiết xuất sạch vị, hạn chế channeling & bọt mịn.`}
        subtitleEn={`Pure-roasted for ${spec.baseMicron[0]}–${spec.baseMicron[1]}µm extraction — consistent flow and clean sweetness.`}
        keywords={
          brewer === 'phin'
            ? ['robusta', 'culi', 'phin', 'đậm', 'sói']
            : brewer === 'espresso'
              ? ['espresso', 'gold', 'blend', 'rồng', 'báo']
              : brewer === 'v60'
                ? ['arabica', 'cầu đất', 'signature', 'reserve', 'cú mèo']
                : brewer === 'coldbrew'
                  ? ['arabica', 'honey', 'hươu', 'sơn la']
                  : ['espresso', 'blend', 'robusta', 'hổ']
        }
        grindHintVi={`Cỡ xay mục tiêu: ${spec.baseMicron[0]}–${spec.baseMicron[1]}µm`}
        grindHintEn={`Target grind: ${spec.baseMicron[0]}–${spec.baseMicron[1]}µm`}
      />
    </div>
  );
};

/* =========================================================================
 * 2. PARTNER CAFE WI-FI QR & TABLE MENU STANDEE STUDIO (/tao-standee-wifi-quan)
 * ========================================================================= */

interface StandeeMenuItem {
  id: string;
  name: string;
  price: string;
  tag: string;
}

const STANDEE_THEMES = [
  {
    id: 'forest_gold',
    name: 'ROAR Forest Gold',
    bgTop: '#003D25',
    bgBottom: '#071710',
    accent: '#C6A667',
    card: 'rgba(255,255,255,0.08)',
    text: '#FFFFFF',
    muted: '#CBD5E1',
  },
  {
    id: 'warm_cream',
    name: 'Minimal Warm Cream',
    bgTop: '#FAF6EE',
    bgBottom: '#EFE6D5',
    accent: '#00552B',
    card: '#FFFFFF',
    text: '#1C1917',
    muted: '#57534E',
  },
  {
    id: 'espresso_noir',
    name: 'Espresso Noir',
    bgTop: '#1A130F',
    bgBottom: '#090705',
    accent: '#E2B86B',
    card: 'rgba(255,255,255,0.07)',
    text: '#FAF5EE',
    muted: '#B8A99A',
  },
];

function escapeWifiField(v: string): string {
  return v.replace(/([\\;,:"])/g, '\\$1');
}

function drawCanvasRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const PartnerWifiStandeePage: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const [cafeName, setCafeName] = useState('THE ROAST HOUSE CAFÉ');
  const [tagline, setTagline] = useState('100% Hạt Rang Mộc Tuyển Chọn · Powered by ROAR COFFEE®');
  const [wifiSsid, setWifiSsid] = useState('RoastHouse_FreeWifi');
  const [wifiPass, setWifiPass] = useState('caphengon2026');
  const [wifiSec, setWifiSec] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [socialHandle, setSocialHandle] = useState('Instagram / TikTok: @roasthouse.vn');
  const [themeId, setThemeId] = useState(STANDEE_THEMES[0].id);
  const [items, setItems] = useState<StandeeMenuItem[]>([
    { id: 'm1', name: 'Cà Phê Sữa Đá Phin Cổ Điển', price: '29K', tag: 'Best Seller' },
    { id: 'm2', name: 'Cà Phê Muối Kem Béo Mịn', price: '35K', tag: 'Signature' },
    { id: 'm3', name: 'Espresso / Americano Đá', price: '32K', tag: '100% Arabica' },
    { id: 'm4', name: 'Bạc Xỉu 3 Tầng Thơm Béo', price: '35K', tag: '' },
    { id: 'm5', name: 'Cold Brew Cam Sả Ủ Lạnh 16H', price: '42K', tag: 'New' },
  ]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeTheme = useMemo(
    () => STANDEE_THEMES.find((th) => th.id === themeId) || STANDEE_THEMES[0],
    [themeId]
  );

  const wifiPayload = useMemo(() => {
    const ssid = escapeWifiField(wifiSsid.trim() || 'ROAR_Guest');
    const pass = wifiSec === 'nopass' ? '' : escapeWifiField(wifiPass);
    return `WIFI:T:${wifiSec};S:${ssid};P:${pass};;`;
  }, [wifiSsid, wifiPass, wifiSec]);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // A5 print-ready ratio (1240 x 1748)
      const W = 1240;
      const H = 1748;
      canvas.width = W;
      canvas.height = H;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, activeTheme.bgTop);
      grad.addColorStop(1, activeTheme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Outer border
      ctx.strokeStyle = activeTheme.accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 4;
      drawCanvasRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      ctx.fillStyle = activeTheme.accent;
      ctx.font = '700 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('ROAR PARTNER CERTIFIED CAFÉ · TABLE STANDEE', W / 2, 120);

      ctx.fillStyle = activeTheme.text;
      ctx.font = '800 58px system-ui, -apple-system, sans-serif';
      ctx.fillText(cafeName.trim().toUpperCase().slice(0, 30), W / 2, 200);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '500 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(tagline.trim().slice(0, 65), W / 2, 250);

      // Wi-Fi QR Box
      ctx.fillStyle = activeTheme.card;
      drawCanvasRoundedRect(ctx, 90, 296, W - 180, 440, 28);
      ctx.fill();

      // Left QR
      ctx.fillStyle = '#FFFFFF';
      drawCanvasRoundedRect(ctx, 134, 340, 352, 352, 24);
      ctx.fill();
      try {
        const qrDataUrl = await QRCode.toDataURL(wifiPayload, {
          width: 316,
          margin: 1,
          color: { dark: '#002B19', light: '#FFFFFF' },
        });
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = qrDataUrl;
        });
        if (cancelled) return;
        ctx.drawImage(img, 152, 358, 316, 316);
      } catch {
        // fallback ignored
      }

      // Right Wi-Fi text
      ctx.textAlign = 'left';
      ctx.fillStyle = activeTheme.accent;
      ctx.font = '800 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('QUÉT QR KẾT NỐI WI-FI TỰ ĐỘNG', 534, 412);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('Tên mạng (Wi-Fi):', 534, 474);
      ctx.fillStyle = activeTheme.text;
      ctx.font = '800 34px monospace';
      ctx.fillText(wifiSsid || '—', 534, 520);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('Mật khẩu (Password):', 534, 586);
      ctx.fillStyle = activeTheme.accent;
      ctx.font = '800 36px monospace';
      ctx.fillText(wifiSec === 'nopass' ? 'Không mật khẩu (Mở)' : wifiPass || '—', 534, 634);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '500 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('Mở Camera điện thoại iPhone / Android để quét ngay', 534, 686);

      // Menu Highlights Section
      ctx.textAlign = 'center';
      ctx.fillStyle = activeTheme.accent;
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.fillText('MÓN NGON ĐỀ XUẤT HÔM NAY · SIGNATURE MENU', W / 2, 818);

      let y = 868;
      items.slice(0, 6).forEach((item) => {
        ctx.fillStyle = activeTheme.card;
        drawCanvasRoundedRect(ctx, 90, y, W - 180, 102, 20);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = activeTheme.text;
        ctx.font = '700 30px system-ui, -apple-system, sans-serif';
        ctx.fillText(item.name.slice(0, 34), 130, y + 60);

        if (item.tag.trim()) {
          ctx.fillStyle = activeTheme.accent;
          ctx.font = '700 20px system-ui, -apple-system, sans-serif';
          ctx.fillText(`★ ${item.tag.trim()}`, 130, y + 88);
        }

        ctx.textAlign = 'right';
        ctx.fillStyle = activeTheme.accent;
        ctx.font = '800 36px monospace';
        ctx.fillText(item.price, W - 130, y + 62);
        y += 120;
      });

      // Footer
      ctx.textAlign = 'center';
      ctx.fillStyle = activeTheme.text;
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(socialHandle, W / 2, 1625);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '500 20px monospace';
      ctx.fillText('HẠT RANG MỘC CUNG ỨNG CHÍNH HÃNG BỞI ROAR COFFEE® · ROARCOFFEE.VN', W / 2, 1672);
      ctx.textAlign = 'left';
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [cafeName, tagline, wifiSsid, wifiPass, wifiSec, socialHandle, items, activeTheme, wifiPayload]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `standee-wifi-${cafeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(t('Đã tải Standee Wi-Fi & Menu chuẩn in A5 (PNG)!', 'Downloaded A5 Wi-Fi & Menu Standee PNG!'));
  };

  const addMenuItem = () => {
    if (items.length >= 6) {
      showToast(t('Standee A5 hiển thị đẹp nhất với tối đa 6 món nổi bật.', 'A5 standee fits up to 6 highlighted drinks.'));
      return;
    }
    setItems((prev) => [...prev, { id: `m-${Date.now()}`, name: 'Món mới đặc biệt', price: '39K', tag: '' }]);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#0F261C] via-[#0A1A13] to-[#06100C] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#C6A667] uppercase tracking-wider flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5" />
              <span>{t('MIỄN PHÍ CHO CHỦ QUÁN B2B · STAND-EE WI-FI QR & MENU ĐỂ BÀN', 'FREE PARTNER CAFÉ UTILITY · WI-FI QR & TABLE STANDEE')}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {t('Tạo Bảng Hiệu Wi-Fi QR & Menu Để Bàn Chuẩn In A5', 'Partner Café Wi-Fi QR & Table Menu Standee Builder')}
            </h1>
            <p className="text-sm text-white/75">
              {t(
                'Nhập tên Wi-Fi, mật khẩu và 4–6 món best-seller của quán — hệ thống tạo mã QR tự động kết nối Wi-Fi trên khung Standee đẹp chuẩn in A5/A6 hoàn toàn miễn phí.',
                'Enter your café Wi-Fi credentials and top drinks to export a print-ready A5 table standee with an instant auto-connect Wi-Fi QR code.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{t('Tải Standee A5 (PNG)', 'Download A5 PNG')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{t('In ngay', 'Print')}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold">{t('Phong cách Standee', 'Standee Theme')}</label>
            <div className="grid grid-cols-3 gap-2">
              {STANDEE_THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setThemeId(th.id)}
                  className={`rounded-xl border py-2 px-2 text-xs font-bold cursor-pointer transition ${
                    themeId === th.id
                      ? 'border-[#00552B] bg-[#00552B] text-white'
                      : 'border-[#202020]/12 dark:border-white/12'
                  }`}
                >
                  {th.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-bold">{t('Thông tin quán & Wi-Fi', 'Café & Wi-Fi Info')}</label>
            <input
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              placeholder="Tên quán café..."
              className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs font-bold"
            />
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Khẩu hiệu ngắn..."
              className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder="Tên mạng Wi-Fi (SSID)"
                className="rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs font-mono"
              />
              <input
                value={wifiPass}
                disabled={wifiSec === 'nopass'}
                onChange={(e) => setWifiPass(e.target.value)}
                placeholder="Mật khẩu Wi-Fi"
                className="rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs font-mono disabled:opacity-45"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={wifiSec}
                onChange={(e) => setWifiSec(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                className="rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs"
              >
                <option value="WPA">Bảo mật WPA / WPA2 (Phổ biến)</option>
                <option value="WEP">Bảo mật WEP</option>
                <option value="nopass">Wi-Fi mở (Không mật khẩu)</option>
              </select>
              <input
                value={socialHandle}
                onChange={(e) => setSocialHandle(e.target.value)}
                placeholder="Instagram / Facebook / Zalo quán"
                className="rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">{t('Món Best-Seller hiển thị (tối đa 6)', 'Signature Menu Items (up to 6)')}</label>
              <button
                type="button"
                onClick={addMenuItem}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('Thêm món', 'Add')}
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    value={item.name}
                    onChange={(e) =>
                      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="col-span-6 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={item.price}
                    onChange={(e) =>
                      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, price: e.target.value } : x)))
                    }
                    className="col-span-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-2 py-1.5 text-xs font-mono text-center"
                  />
                  <input
                    value={item.tag}
                    onChange={(e) =>
                      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, tag: e.target.value } : x)))
                    }
                    placeholder="Nhãn"
                    className="col-span-3 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                    className="col-span-1 text-rose-500 hover:bg-rose-500/10 p-1 rounded cursor-pointer flex justify-center"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col items-center">
          <canvas
            ref={canvasRef}
            className="w-full max-w-[460px] rounded-2xl shadow-lg border border-[#202020]/10 dark:border-white/10"
          />
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-3 text-center">
            {t(
              'Khổ xuất 1240×1748px (tỷ lệ chuẩn A5/A6). Quét thử bằng camera điện thoại ngay trên màn hình để kiểm tra Wi-Fi QR.',
              'Print-ready 1240×1748px A5/A6 canvas. Scan directly on screen with your phone camera to test instant Wi-Fi join.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
