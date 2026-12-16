import { useEffect, useRef, useState } from 'react';

/** Six separate boxes; each keeps its own position. onChange gets the joined digits ('' for empty boxes). */
export default function OtpInput({ value, onChange, length = 6, autoFocus = true }) {
  const refs = useRef([]);
  const [cells, setCells] = useState(() => Array.from({ length }, (_, i) => value[i] || ''));
  useEffect(() => { if (value === '') setCells(Array(length).fill('')); }, [value, length]);

  const commit = (next) => { setCells(next); onChange(next.join('')); };
  const fillFrom = (start, digits) => {
    const next = [...cells];
    let i = start;
    for (const d of digits) { if (i >= length) break; next[i++] = d; }
    commit(next);
    refs.current[Math.min(i, length - 1)]?.focus();
  };

  return (
    <div className="otp" role="group" aria-label="Verification code">
      {cells.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`} value={d} autoFocus={autoFocus && i === 0}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '');
            if (!v) { const next = [...cells]; next[i] = ''; commit(next); return; }
            if (v.length > 1) {
              // Typing over an existing digit gives two characters: keep the new one. A longer value is a paste/autofill.
              const fresh = v.length === 2 && d && v.includes(d) ? v.replace(d, '') || v[1] : v;
              fillFrom(i, fresh.split(''));
              return;
            }
            fillFrom(i, [v]);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d && i > 0) { e.preventDefault(); const next = [...cells]; next[i - 1] = ''; commit(next); refs.current[i - 1]?.focus(); }
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => { e.preventDefault(); const v = e.clipboardData.getData('text').replace(/\D/g, ''); if (v) fillFrom(v.length >= length ? 0 : i, v.slice(0, length).split('')); }} />
      ))}
    </div>
  );
}
