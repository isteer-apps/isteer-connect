import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react';
import { useAuth } from './auth';
import { APP, warmUp } from './api';
import { Mark } from './ui';
import worldDots from './assets/world-dots.svg';
import worldPins from './assets/world-pins.json';

/** Soft moving network of dots and lines (decorative, pauses when hidden, off for reduced motion). */
export function NetworkLines({ density = 0.00009 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, pts = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const r = c.getBoundingClientRect(); w = r.width; h = r.height;
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(18, Math.min(70, Math.round(w * h * density)));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25 }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const max = Math.min(170, Math.max(110, w / 6));
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!reduce) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
          if (d < max) { ctx.strokeStyle = `rgba(255,255,255,${(1 - d / max) * .35})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    resize(); draw();
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(); });
    ro.observe(c);
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) raf = requestAnimationFrame(draw); };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [density]);
  return <canvas ref={ref} className="net" aria-hidden="true" />;
}

function WorldMap() {
  const [, , vw, vh] = worldPins.viewBox.split(' ').map(Number);
  const pins = [['usa', 'USA'], ['india', 'India'], ['singapore', 'Singapore']];
  return (
    <div className="map" aria-hidden="true">
      <div style={{ position: 'relative' }}>
        <img src={worldDots} alt="" draggable="false" />
        {pins.map(([k, label], i) => (
          <div key={k} className="pin fade-up" style={{ left: `${(worldPins.pins[k].x / vw) * 100}%`, top: `${(worldPins.pins[k].y / vh) * 100}%`, animationDelay: `${0.9 + i * .25}s`, flexDirection: k === 'singapore' ? 'row' : 'row' }}>
            <i /><span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Six code boxes. Keeps each digit in its own slot; accepts typing, paste and phone auto-fill. */
function OtpBoxes({ value, onChange, onDone, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => (value[i] && value[i] !== ' ' ? value[i] : ''));
  const emit = (arr) => {
    onChange(arr.map((x) => x || ' ').join('').replace(/\s+$/, ''));
    if (arr.every(Boolean)) onDone(arr.join(''));
  };
  const fillFrom = (i, str) => {
    const next = [...digits];
    str.split('').forEach((ch, k) => { if (i + k < 6) next[i + k] = ch; });
    refs.current[Math.min(i + str.length, 5)]?.focus();
    emit(next);
  };
  return (
    <div className="otp" onPaste={(e) => {
      const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
      if (t) { e.preventDefault(); fillFrom(t.length === 6 ? 0 : Math.max(0, digits.findIndex((x) => !x)), t); }
    }}>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          value={d} disabled={disabled} aria-label={`Digit ${i + 1}`} autoFocus={i === 0}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            let v = e.target.value.replace(/\D/g, '');
            if (v.length >= 6) { fillFrom(0, v.slice(0, 6)); return; }              // phone auto-fill or full paste
            if (v.length === 2 && d) v = v.startsWith(d) ? v[1] : v[0];               // typed over an existing digit
            if (v.length > 1) { fillFrom(i, v); return; }                              // partial paste
            const next = [...digits]; next[i] = v; emit(next);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) { e.preventDefault(); const next = [...digits]; next[i - 1] = ''; emit(next); refs.current[i - 1]?.focus(); }
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
          }} />
      ))}
    </div>
  );
}

export function LoginScreen({ blocked }) {
  const auth = useAuth();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('isteer.pulse.email') || ''; } catch { return ''; } });
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [signup, setSignup] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(blocked || null);
  const [wait, setWait] = useState(0);
  const admin = APP === 'admin';

  useEffect(() => { warmUp(); }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const fullEmail = () => { const e = email.trim().toLowerCase(); return e.includes('@') ? e : e + '@isteer.com'; };

  const sendCode = async (e) => {
    e?.preventDefault();
    setError(null); setBusy(true);
    try {
      await auth.start(fullEmail());
      try { localStorage.setItem('isteer.pulse.email', fullEmail()); } catch { /* ignore */ }
      setStep('code'); setCode(''); setWait(45);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const verify = async (c) => {
    if (busy) return;
    setError(null); setBusy(true);
    try {
      const r = await auth.verify(fullEmail(), c);
      if (r?.newUser) { setSignup(r.signupToken); setName(r.suggestedName || ''); setStep('name'); }
    } catch (err) { setError(err.message); setCode(''); } finally { setBusy(false); }
  };
  const finish = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) { setError('Please enter your full name.'); return; }
    setError(null); setBusy(true);
    try { await auth.complete(signup, name.trim()); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="login">
      <div>
        <div className="login-mobile-top">
          <NetworkLines density={0.0004} />
          <Mark animate title="" />
          <div className="word">iSteer {admin ? 'Pulse Admin' : 'Pulse'}<small>Activity · Progress · Outcome</small></div>
        </div>
        <div className="login-form">
          <div className="brand-row"><Mark style={{ height: 30, width: 'auto' }} title="" /><span className="bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>iSteer {admin ? 'Pulse Admin' : 'Pulse'}</span></div>

          {step === 'email' && (
            <form className="col" style={{ gap: 22 }} onSubmit={sendCode}>
              <div className="col" style={{ gap: 6 }}>
                <h1>{admin ? 'Admin sign in' : 'Sign in'}</h1>
                <p className="muted">{admin ? 'Team dashboards, calendars and weekly reports.' : 'Record your daily activity, progress and outcome in two minutes.'}</p>
              </div>
              <div className="field">
                <label className="label" htmlFor="email">Work email</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={18} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--ink-3)' }} />
                  <input id="email" className="input" style={{ paddingLeft: 40 }} type="text" inputMode="email" autoComplete="email" autoFocus
                    placeholder="name@isteer.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <span className="hint">We&apos;ll email you a 6-digit code. No password needed.</span>
              </div>
              {error && <p className="error-text" role="alert">{error}</p>}
              <button className="btn lg block" disabled={busy || !email.trim()}>{busy ? <span className="spinner" /> : <>Continue <ArrowRight size={18} /></>}</button>
            </form>
          )}

          {step === 'code' && (
            <div className="col" style={{ gap: 22 }}>
              <button className="btn ghost sm" style={{ alignSelf: 'flex-start', marginLeft: -10 }} onClick={() => { setStep('email'); setError(null); }}><ArrowLeft size={16} /> Change email</button>
              <div className="col" style={{ gap: 6 }}>
                <h1>Check your email</h1>
                <p className="muted">Enter the code we sent to <b style={{ color: 'var(--ink)' }}>{fullEmail()}</b>. It may take a minute, and can land in Spam.</p>
              </div>
              <OtpBoxes value={code} onChange={setCode} onDone={verify} disabled={busy} />
              {error && <p className="error-text" role="alert">{error}</p>}
              <button className="btn lg block" disabled={busy || code.replace(/\s/g, '').length < 6} onClick={() => verify(code.replace(/\s/g, ''))}>{busy ? <span className="spinner" /> : 'Verify and continue'}</button>
              <p className="small muted" style={{ textAlign: 'center' }}>
                Didn&apos;t get it? {wait > 0 ? <span>Send again in {wait}s</span> : <button className="btn ghost sm" onClick={sendCode} style={{ display: 'inline-flex' }}>Send a new code</button>}
              </p>
            </div>
          )}

          {step === 'name' && (
            <form className="col" style={{ gap: 22 }} onSubmit={finish}>
              <div className="col" style={{ gap: 6 }}>
                <h1>Welcome to Pulse</h1>
                <p className="muted">One last thing: how should your name appear?</p>
              </div>
              <div className="field">
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" className="input" autoFocus autoComplete="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </div>
              {error && <p className="error-text" role="alert">{error}</p>}
              <button className="btn lg block" disabled={busy}>{busy ? <span className="spinner" /> : 'Get started'}</button>
            </form>
          )}
          <p className="tiny muted" style={{ textAlign: 'center' }}>For iSteer employees only · Use your official iSteer email</p>
        </div>
      </div>

      <div className="login-art">
        <NetworkLines />
        <WorldMap />
        <div className="hero">
          <div className="lockup">
            <Mark animate title="" />
            <div className="word fade-up" style={{ animationDelay: '.5s' }}>iSteer<small>{admin ? 'Pulse · Admin' : 'Pulse'}</small></div>
          </div>
          <div className="tag fade-up" style={{ animationDelay: '.8s' }}>Linking expertise. Leading success.</div>
          <p className="lead fade-up" style={{ animationDelay: '1s' }}>
            {admin ? 'See how every team is moving, day by day. Spot blockers early and give timely guidance.'
              : 'Reflect on what you did, recognise what moved forward, and show the value you create, one day at a time.'}
          </p>
        </div>
      </div>
    </div>
  );
}
