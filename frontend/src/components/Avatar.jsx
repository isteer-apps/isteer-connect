import { fileUrl } from '../api/client';

const PALETTE = ['#077BB1', '#157A43', '#A3245F', '#C25A14', '#5A2FB0', '#0B7285', '#125C7E', '#8A4B08'];
export function colorFor(seed = '') {
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
export const initials = (name = '?') => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

export function Stone({ stone, size = 22, framed = true, style }) {
  if (!stone?.tier) return null;
  const w = size, h = Math.round(size * 0.9);
  const label = stone.tier === 'DIAMOND' ? 'Founding member' : `${stone.tier.toLowerCase()} stone, ${stone.years} year${stone.years === 1 ? '' : 's'} at iSteer`;
  const mark = stone.tier === 'DIAMOND'
    ? <svg width={w * 0.5} height={w * 0.5} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="currentColor" /></svg>
    : stone.years;
  const inner = <span className={`stone ${stone.tier}`} style={{ position: framed ? 'absolute' : 'relative', inset: framed ? 3 : 'auto', right: 'auto', bottom: 'auto', width: w - (framed ? 6 : 0), height: h - (framed ? 6 : 0), fontSize: Math.round(size * 0.46) }}>{mark}</span>;
  if (!framed) return <span role="img" aria-label={label} style={{ display: 'inline-flex', ...style }}>{inner}</span>;
  return <span role="img" aria-label={label} className="stone-frame" style={{ width: w, height: h, ...style }}>{inner}</span>;
}

/**
 * Profile picture with optional story ring and tenure stone.
 * The founder diamond is shown only on the profile page (showDiamond), never next to names.
 */
export default function Avatar({ user, size = 40, ring = false, seen = false, stone = true, showDiamond = false, onClick, className = '' }) {
  if (!user) return null;
  const name = user.fullName || user.username || '?';
  const src = fileUrl(user.avatarUrl);
  const st = user.stone?.tier ? user.stone : null;
  const showStone = stone && st && size >= 34;
  const stoneSize = Math.max(18, Math.round(size * 0.36));
  const content = src
    ? <img className="avatar-img" src={src} alt="" loading="lazy" />
    : <span className="avatar-img" style={{ background: colorFor(user.username || name), fontSize: Math.round(size * 0.36) }}>{initials(name)}</span>;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-label={onClick ? `${name}${ring ? ', view story' : ''}` : undefined}
      className={`avatar ${ring ? 'ring' : ''} ${ring && seen ? 'seen' : ''} ${className}`}
      style={{ width: size, height: size, border: onClick ? 'none' : undefined, padding: ring ? 3 : 0, background: ring ? undefined : 'transparent', display: 'inline-block' }}>
      <span className="avatar-inner" style={{ display: 'block' }}>{content}</span>
      {showStone && <Stone stone={st} size={stoneSize} />}
      {showDiamond && user.founder && <Stone stone={{ tier: 'DIAMOND' }} size={stoneSize} style={{ right: 'auto', left: -5 }} />}
    </Tag>
  );
}
