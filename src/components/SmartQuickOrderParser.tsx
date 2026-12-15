import React, { useMemo, useRef, useState } from 'react';
import { Mic, MicOff, ShoppingBag, Sparkles, Wand2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';

interface ParsedOrderLine {
  product: Product;
  qty: number;
  variantLabel: string;
  unitPriceVnd: number;
  unitPriceUsd: number;
}

const SAMPLE_SENTENCES = [
  '2 gói Sư Tử xay phin và 1 hộp phin giấy',
  '1 túi Báo Đen xay espresso, 2 túi Arabica nguyên hạt',
  '3 hộp cà phê hòa tan và 1 hũ hạt điều rang',
];

const NUMBER_WORDS: Record<string, number> = {
  mot: 1,
  một: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  bốn: 4,
  nam: 5,
  năm: 5,
  sau: 6,
  sáu: 6,
  bay: 7,
  bảy: 7,
  tam: 8,
  tám: 8,
  chin: 9,
  chín: 9,
  muoi: 10,
  mười: 10,
};

function normalizeVi(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectGrindLabel(chunkNorm: string, product: Product): string {
  const defaultVariant = product.variants?.[0]?.label || (product.category === 'roasted_beans' ? '1 kg' : '250g');
  if (chunkNorm.includes('espresso') || chunkNorm.includes('pha may') || chunkNorm.includes('xay may')) {
    return `${defaultVariant} · Xay Máy Espresso`;
  }
  if (chunkNorm.includes('xay phin') || chunkNorm.includes('pha phin')) {
    return `${defaultVariant} · Xay Phin Truyền Thống`;
  }
  if (chunkNorm.includes('v60') || chunkNorm.includes('pour')) {
    return `${defaultVariant} · Xay Pour-Over V60`;
  }
  if (chunkNorm.includes('cold brew') || chunkNorm.includes('u lanh')) {
    return `${defaultVariant} · Xay Cold Brew`;
  }
  if (chunkNorm.includes('nguyen hat') || chunkNorm.includes('whole bean')) {
    return `${defaultVariant} · Nguyên Hạt`;
  }
  return defaultVariant;
}

function parseSentenceToLines(sentence: string, products: Product[]): ParsedOrderLine[] {
  if (!sentence.trim() || products.length === 0) return [];
  const rawChunks = sentence
    .split(/(?:,|;|\+|\bvà\b|\bva\b|\bvoi\b|\bvới\b|\bcùng\b|\bcung\b|\n)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const results: ParsedOrderLine[] = [];

  for (const chunk of rawChunks) {
    const norm = normalizeVi(chunk);
    const numMatch = norm.match(/\b(\d{1,2})\b/);
    let qty = numMatch ? Math.max(1, Math.min(30, Number(numMatch[1]))) : 1;
    if (!numMatch) {
      for (const [word, val] of Object.entries(NUMBER_WORDS)) {
        if (new RegExp(`\\b${word}\\b`).test(norm)) {
          qty = val;
          break;
        }
      }
    }

    const tokens = norm
      .split(' ')
      .filter((w) => w.length >= 2 && !['goi', 'tui', 'hop', 'hu', 'lon', 'kg', 'ky', 'can', 'xay', 'pha', 'may', 'cho', 'toi', 'lay', 'dat', 'them', 'mua', 'cai', 'bo', 'set', 'ca', 'phe'].includes(w));

    let bestProduct: Product | null = null;
    let bestScore = 0;

    for (const p of products) {
      const haystack = normalizeVi(`${p.name_vi} ${p.name_en || ''} ${p.slug} ${p.category} ${p.sub_category || ''}`);
      let score = 0;

      if (norm.includes('phin giay') || norm.includes('drip')) {
        if (p.category === 'drip_bag' || haystack.includes('phin giay')) score += 6;
      }
      if (norm.includes('hoa tan') || norm.includes('instant')) {
        if (p.category === 'instant') score += 6;
      }
      if (norm.includes('hat dieu') || norm.includes('macca') || norm.includes('cacao') || norm.includes('granola')) {
        if (p.category === 'nuts_snacks_cacao') score += 4;
      }
      if (norm.includes('tieu')) {
        if (p.category === 'pepper') score += 6;
      }

      for (const tok of tokens) {
        if (haystack.includes(tok)) {
          score += tok.length >= 4 ? 3 : 2;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestProduct = p;
      }
    }

    if (bestProduct && bestScore >= 2) {
      const variantLabel = detectGrindLabel(norm, bestProduct);
      const firstVariant = bestProduct.variants?.[0];
      results.push({
        product: bestProduct,
        qty,
        variantLabel,
        unitPriceVnd: firstVariant?.priceVnd || bestProduct.price_vnd,
        unitPriceUsd: firstVariant?.priceUsd || bestProduct.price_usd,
      });
    }
  }

  return results;
}

export const SmartQuickOrderParser: React.FC<{ products: Product[] }> = ({ products }) => {
  const { t } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast } = useStore();

  const [sentence, setSentence] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const parsedLines = useMemo(() => parseSentenceToLines(sentence, products), [sentence, products]);
  const totalVnd = parsedLines.reduce((sum, l) => sum + l.unitPriceVnd * l.qty, 0);

  const handleToggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(t('Trình duyệt chưa hỗ trợ thu giọng nói — hãy gõ trực tiếp 1 câu ngắn vào ô nhé!', 'Voice input not supported in this browser — type your sentence directly!'));
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (evt: any) => {
        const transcript = evt?.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setSentence((prev) => (prev ? `${prev}, ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleAddAllParsed = () => {
    if (parsedLines.length === 0) return;
    for (const line of parsedLines) {
      addToCart({
        productId: line.product.id,
        slug: line.product.slug,
        sku: line.product.sku,
        nameVi: line.product.name_vi,
        nameEn: line.product.name_en,
        variantLabel: line.variantLabel,
        unitPriceVnd: line.unitPriceVnd,
        unitPriceUsd: line.unitPriceUsd,
        quantity: line.qty,
        imageKey: line.product.image_key,
        unit: line.product.category === 'roasted_beans' ? 'kg' : 'unit',
        pricingTiers: line.product.pricing_tiers,
      });
    }
    setCartOpen(true);
    setSentence('');
    showToast(
      t(
        `Đã tự động bóc tách & thêm ${parsedLines.length} dòng sản phẩm vào giỏ hàng!`,
        `Parsed and added ${parsedLines.length} item(s) directly to your cart!`
      )
    );
  };

  return (
    <div className="rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#14201A] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Wand2 className="w-3.5 h-3.5" />
            <span>{t('Đặt Hàng 1 Câu Thông Minh · Gõ hoặc Đọc Bằng Giọng Nói', '1-Sentence Smart Quick-Order Parser · Text or Voice')}</span>
          </p>
          <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
            {t(
              'Tự nhận diện tên sản phẩm ROAR, số lượng và cỡ xay (phin, espresso, V60, nguyên hạt) để nạp thẳng vào giỏ.',
              'Automatically detects ROAR products, quantities, and grind preferences from a single natural sentence.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_SENTENCES.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSentence(sample)}
              className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
            >
              {t(`Thử mẫu #${idx + 1}`, `Sample #${idx + 1}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder={t(
              'VD: 2 gói Sư Tử xay phin, 1 túi Báo Đen xay espresso và 1 hộp phin giấy...',
              'e.g., 2 Lion phin grind, 1 Black Panther espresso, and 1 drip bag box...'
            )}
            className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0D1511] text-xs sm:text-sm"
          />
          <button
            type="button"
            onClick={handleToggleVoice}
            aria-label={listening ? 'Dừng thu âm' : 'Đọc đơn hàng bằng giọng nói'}
            className={`absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              listening
                ? 'bg-red-600 text-white'
                : 'bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/20'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>

        <button
          type="button"
          disabled={parsedLines.length === 0}
          onClick={handleAddAllParsed}
          className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667]" />
          <span>
            {parsedLines.length > 0
              ? t(`Thêm ${parsedLines.length} món (${formatPrice(totalVnd)})`, `Add ${parsedLines.length} items (${formatPrice(totalVnd)})`)
              : t('Thêm nhanh vào giỏ', 'Quick Add to Cart')}
          </span>
        </button>
      </div>

      {parsedLines.length > 0 && (
        <div className="pt-2 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap gap-2">
          {parsedLines.map((line, i) => (
            <div
              key={`${line.product.id}-${i}`}
              className="rounded-lg bg-[#F8F5EF] dark:bg-[#0D1511] border border-[#00552B]/20 dark:border-[#C6A667]/25 px-3 py-1.5 text-xs flex items-center gap-2"
            >
              <Sparkles className="w-3 h-3 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{line.qty}×</span>
              <span className="font-semibold text-[#111111] dark:text-white">{line.product.name_vi}</span>
              <span className="text-[#202020]/60 dark:text-white/60">({line.variantLabel})</span>
              <span className="font-mono font-semibold tabular-nums">{formatPrice(line.unitPriceVnd * line.qty)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
