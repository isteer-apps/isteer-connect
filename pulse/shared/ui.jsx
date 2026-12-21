import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

/* ---------- brand ---------- */
export function Mark({ className, style, title = 'iSteer', animate = false }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={(className || '') + (animate ? ' mark-anim' : '')} style={style} viewBox="0 0 142 136" role="img" aria-label={title}>
      <defs>
        <linearGradient id={`dk${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1B709C" /><stop offset="1" stopColor="#125C7E" /></linearGradient>
        <linearGradient id={`or${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#F79A45" /><stop offset=".6" stopColor="#F6853C" /><stop offset="1" stopColor="#F37B30" /></linearGradient>
        <clipPath id={`cr${id}`}><rect x="37" y="0" width="110" height="136" /></clipPath>
      </defs>
      <path className="m-blue" d="M9 9 L9 127 L104 68 Z" fill="#118AC3" stroke="#118AC3" strokeWidth="10" strokeLinejoin="round" />
      <path className="m-dark" clipPath={`url(#cr${id})`} d="M9 9 L9 127 L104 68 Z" fill={`url(#dk${id})`} stroke={`url(#dk${id})`} strokeWidth="10" strokeLinejoin="round" />
      <path className="m-gap" d="M43 9 L131 68 L43 127" fill="none" stroke="#FFFFFF" strokeWidth="21" strokeLinejoin="round" strokeLinecap="round" />
      <path className="m-orange" d="M43 9 L131 68 L43 127" fill="none" stroke={`url(#or${id})`} strokeWidth="12.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLockup({ sub = 'Pulse', size = 28, light = false }) {
  return (
    <span className="row" style={{ gap: 10 }}>
      <Mark style={{ height: size + 6, width: 'auto' }} title="" />
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: size * .78, letterSpacing: '-.02em', color: light ? '#fff' : 'var(--ink)', lineHeight: 1 }}>
        iSteer <span style={{ color: light ? 'rgba(255,255,255,.85)' : 'var(--brand)', fontWeight: 700 }}>{sub}</span>
      </span>
    </span>
  );
}

/* ---------- avatar ---------- */
const PALETTE = ['#077BB1', '#125C7E', '#0E7490', '#4F46E5', '#7C3AED', '#B45309', '#15803D', '#BE185D', '#C2410C', '#0F766E'];
export function initials(name = '') {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
}
export function Avatar({ person, size = 36 }) {
  const name = person?.name || '';
  const bg = PALETTE[(person?.id || name.length) % PALETTE.length];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * .38, background: bg }} title={name}>
      {person?.avatarUrl ? <img src={person.avatarUrl} alt="" loading="lazy" /> : initials(name)}
    </span>
  );
}

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'info') => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'error' ? 5200 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- modal ---------- */
export function Modal({ title, onClose, children, footer, wide, sheet = true }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className={'overlay' + (sheet ? ' sheet' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-h">
          <h3 className="grow">{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, text, confirmText = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button className="btn ghost" onClick={onClose}>Cancel</button>
      <button className={'btn ' + (danger ? 'danger' : '')} disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } finally { setBusy(false); } }}>
        {busy && <span className="spinner" />}{confirmText}
      </button>
    </>}>
      <p className="muted">{text}</p>
    </Modal>
  );
}

/* ---------- dropdown ---------- */
export function Dropdown({ trigger, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="menu-wrap" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={'menu ' + (align === 'left' ? 'left' : '')} onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}

/* ---------- data loading ---------- */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const seq = useRef(0);
  const run = useCallback(async (silent) => {
    const n = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      if (n === seq.current) setState({ loading: false, data, error: null });
      return data;
    } catch (e) {
      if (n === seq.current) setState((s) => ({ loading: false, data: s.data, error: e }));
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="card pad" style={{ textAlign: 'center' }}>
      <p className="bold">Couldn&apos;t load this</p>
      <p className="muted small" style={{ margin: '4px 0 12px' }}>{error?.message || 'Something went wrong.'}</p>
      {onRetry && <button className="btn soft sm" onClick={() => onRetry()}>Try again</button>}
    </div>
  );
}

/* ---------- auto-growing textarea ---------- */
export function AutoText({ value, onChange, minRows = 3, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 420) + 'px';
  }, [value]);
  return <textarea ref={ref} className="textarea" rows={minRows} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

/* ---------- time ---------- */
export const fmtDay = (d) => dayjs(d).format('ddd, D MMM');
export const fmtDayLong = (d) => dayjs(d).format('dddd, D MMMM YYYY');
export const fmtTime = (t) => dayjs(t).format('h:mm A');
export const fmtWhen = (t) => {
  const d = dayjs(t);
  if (d.isSame(dayjs(), 'day')) return d.format('h:mm A');
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return 'Yesterday ' + d.format('h:mm A');
  return d.format('D MMM, h:mm A');
};
export const ago = (t) => dayjs(t).fromNow();
export const pct = (v) => (v === null || v === undefined ? '–' : `${Number.isInteger(v) ? v : v.toFixed(1)}%`);
export const rateTone = (v) => (v === null || v === undefined ? '' : v >= 90 ? 'ok' : v >= 70 ? 'warn' : 'bad');

export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(t); }, [intervalMs]);
  return now;
}
