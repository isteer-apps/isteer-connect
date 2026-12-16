export const Spinner = ({ style }) => <div className="spinner" style={style} role="progressbar" aria-label="Loading" />;
export function Loading() { return <div className="center" style={{ padding: 40 }}><Spinner /></div>; }
export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      {Icon && <Icon size={34} strokeWidth={1.6} />}
      {title && <h3 style={{ color: 'var(--ink)' }}>{title}</h3>}
      {text && <p className="small">{text}</p>}
      {action}
    </div>
  );
}
export function ErrorBox({ error, onRetry }) {
  return (
    <div className="empty">
      <p className="small">{error?.message || 'Could not load this.'}</p>
      {onRetry && <button className="btn btn-secondary btn-sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function CommunityIcon({ c, size = 40, radius }) {
  const r = radius ?? Math.round(size * 0.28);
  return (
    <span style={{ width: size, height: size, borderRadius: r, background: c?.color || 'var(--brand)', color: '#fff', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: Math.round(size * 0.42), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
      {c?.iconUrl ? <img src={c.iconUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (c?.name || '?').trim()[0]?.toUpperCase()}
    </span>
  );
}
