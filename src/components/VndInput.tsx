import React, { useEffect, useRef, useState } from 'react';
import { formatRawVndInput, formatVndNumber, parseVndNumber } from '../lib/currencyFormat';

export interface VndInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'> {
  value?: number | string | null;
  defaultValue?: number | string | null;
  onValueChange?: (val: number | null) => void;
  onBlurValue?: (val: number) => void;
  allowNegative?: boolean;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
  suffix?: string;
  wrapperClassName?: string;
}

function toDisplayString(
  val: number | string | null | undefined,
  allowEmpty: boolean,
  allowNegative: boolean
): string {
  if (val === null || val === undefined || val === '') {
    return allowEmpty ? '' : '0';
  }
  if (typeof val === 'string') {
    if (allowNegative && val.trim() === '-') return '-';
    return formatRawVndInput(val, allowNegative);
  }
  if (!Number.isFinite(val)) return allowEmpty ? '' : '0';
  return formatVndNumber(val);
}

export const VndInput: React.FC<VndInputProps> = ({
  value,
  defaultValue,
  onValueChange,
  onBlurValue,
  allowNegative = false,
  allowEmpty = false,
  min,
  max,
  suffix,
  className = '',
  wrapperClassName = '',
  placeholder,
  disabled,
  required,
  ...rest
}) => {
  const isControlled = value !== undefined;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [internalText, setInternalText] = useState<string>(() =>
    toDisplayString(isControlled ? value : defaultValue, allowEmpty, allowNegative)
  );
  const [focused, setFocused] = useState(false);

  // Sync external controlled value when not actively typing an intermediate state (e.g. "-" or "")
  useEffect(() => {
    if (!isControlled) return;
    if (focused) {
      const currentParsed = internalText === '' || internalText === '-' ? null : parseVndNumber(internalText, allowNegative);
      const extNum =
        value === null || value === undefined || value === ''
          ? null
          : typeof value === 'number'
            ? value
            : parseVndNumber(value, allowNegative);
      if (currentParsed === extNum) return;
    }
    setInternalText(toDisplayString(value, allowEmpty, allowNegative));
  }, [value, isControlled, allowEmpty, allowNegative, focused]);

  // Sync defaultValue if uncontrolled and parent refreshes item (e.g. after save)
  useEffect(() => {
    if (isControlled || focused) return;
    setInternalText(toDisplayString(defaultValue, allowEmpty, allowNegative));
  }, [defaultValue, isControlled, allowEmpty, allowNegative, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const selStart = e.target.selectionStart ?? raw.length;
    // Count how many digits (and optional leading minus) sit before caret
    const prefixRaw = raw.slice(0, selStart);
    const digitsBeforeCaret = (prefixRaw.match(/\d/g) || []).length;
    const hasLeadingMinusBefore = allowNegative && prefixRaw.trimStart().startsWith('-');

    const formatted = formatRawVndInput(raw, allowNegative);
    setInternalText(formatted);

    // Restore caret right after the same count of digits
    window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      let pos = 0;
      let seenDigits = 0;
      if (hasLeadingMinusBefore && formatted.startsWith('-')) {
        pos = 1;
      }
      while (pos < formatted.length && seenDigits < digitsBeforeCaret) {
        if (/\d/.test(formatted[pos])) seenDigits++;
        pos++;
      }
      el.setSelectionRange(pos, pos);
    });

    if (formatted === '' || formatted === '-') {
      if (allowEmpty) {
        onValueChange?.(null);
      } else {
        onValueChange?.(0);
      }
      return;
    }

    let parsed = parseVndNumber(formatted, allowNegative);
    if (typeof min === 'number' && !allowNegative && parsed < min && formatted.length >= String(min).length) {
      // Do not forcibly clamp while typing small prefixes; clamp on blur
    }
    if (typeof max === 'number' && parsed > max) {
      parsed = max;
      setInternalText(formatVndNumber(parsed));
    }
    onValueChange?.(parsed);
  };

  const handleBlur = () => {
    setFocused(false);
    if ((internalText === '' || internalText === '-') && allowEmpty) {
      setInternalText('');
      onValueChange?.(null);
      return;
    }
    let parsed = parseVndNumber(internalText, allowNegative);
    if (typeof min === 'number' && parsed < min) parsed = min;
    if (typeof max === 'number' && parsed > max) parsed = max;
    const cleanText = formatVndNumber(parsed);
    setInternalText(cleanText);
    onValueChange?.(parsed);
    onBlurValue?.(parsed);
  };

  const inputEl = (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode={allowNegative ? 'text' : 'numeric'}
      autoComplete="off"
      value={internalText}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onChange={handleChange}
      onBlur={handleBlur}
      className={`${className}${suffix ? ' pr-7' : ''}`}
    />
  );

  if (!suffix) return inputEl;

  return (
    <div className={`relative inline-flex items-center ${wrapperClassName || 'w-full'}`}>
      {inputEl}
      <span className="pointer-events-none absolute right-2.5 text-[11px] font-mono font-semibold text-slate-400 dark:text-white/45 select-none">
        {suffix}
      </span>
    </div>
  );
};
