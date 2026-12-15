import React, { useMemo } from 'react';
import { isValidEan13 } from '../lib/pricing';

// Standard GS1 EAN-13 L/G/R bit patterns
const L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];
const G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
];
const R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
];
const FIRST_DIGIT_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

function encodeEan13Bits(code: string): string | null {
  const clean = code.replace(/\D/g, '');
  if (!isValidEan13(clean)) return null;
  const digits = clean.split('').map(Number);
  const parity = FIRST_DIGIT_PARITY[digits[0]];
  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i++) {
    bits += parity[i - 1] === 'L' ? L_CODES[digits[i]] : G_CODES[digits[i]];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i++) {
    bits += R_CODES[digits[i]];
  }
  bits += '101'; // Right guard
  return bits;
}

interface Ean13BarcodeSvgProps {
  code: string;
  height?: number;
  className?: string;
}

export const Ean13BarcodeSvg: React.FC<Ean13BarcodeSvgProps> = ({
  code,
  height = 44,
  className = '',
}) => {
  const clean = code.replace(/\D/g, '');
  const bits = useMemo(() => encodeEan13Bits(clean), [clean]);

  if (!bits) return null;

  const moduleW = 2;
  const quietLeft = 18;
  const quietRight = 12;
  const totalW = quietLeft + bits.length * moduleW + quietRight;
  const textY = height + 13;
  const totalH = height + 17;

  // Guard positions (indices 0..2, 45..49, 92..94) extend slightly downward per GS1 standard
  const isGuard = (idx: number) => idx < 3 || (idx >= 45 && idx <= 49) || idx >= 92;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className={`bg-white rounded-md p-1.5 select-all ${className}`}
      role="img"
      aria-label={`GS1 EAN-13 Barcode ${clean}`}
    >
      <rect x="0" y="0" width={totalW} height={totalH} fill="#FFFFFF" />
      {bits.split('').map((bit, idx) =>
        bit === '1' ? (
          <rect
            key={idx}
            x={quietLeft + idx * moduleW}
            y={2}
            width={moduleW}
            height={isGuard(idx) ? height + 4 : height - 2}
            fill="#111111"
          />
        ) : null
      )}
      <text
        x={7}
        y={textY}
        fontSize="12"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="700"
        fill="#111111"
      >
        {clean[0]}
      </text>
      <text
        x={quietLeft + 46}
        y={textY}
        textAnchor="middle"
        fontSize="12"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="700"
        letterSpacing="1.4"
        fill="#111111"
      >
        {clean.slice(1, 7)}
      </text>
      <text
        x={quietLeft + 142}
        y={textY}
        textAnchor="middle"
        fontSize="12"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="700"
        letterSpacing="1.4"
        fill="#111111"
      >
        {clean.slice(7, 13)}
      </text>
    </svg>
  );
};

export default Ean13BarcodeSvg;
