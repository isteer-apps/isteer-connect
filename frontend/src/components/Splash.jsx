import { useEffect, useState } from 'react';
import { Mark, Wordmark } from './Logo';
import { BRAND } from '../config/brand';

const KEY = 'isteer.splash.lastShown';
const today = () => new Date().toLocaleDateString('en-CA');

// 2-second logo intro, shown on the first open of each day only.
export function shouldShowSplash() {
  if (!BRAND.splashOncePerDay) return true;
  try { return localStorage.getItem(KEY) !== today(); } catch { return false; }
}

export default function Splash({ onDone }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, today()); } catch { /* private mode */ }
    const t = setTimeout(() => { setGone(true); onDone?.(); }, 2000);
    return () => clearTimeout(t);
  }, [onDone]);
  if (gone) return null;
  const [first, ...rest] = BRAND.tagline.split('. ');
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-logo">
        <Mark className="splash-mark" title="" />
        <Wordmark className="splash-word" />
      </div>
      <p className="splash-tag">{first}{rest.length ? '. ' : ''}<b>{rest.join('. ')}</b></p>
    </div>
  );
}
