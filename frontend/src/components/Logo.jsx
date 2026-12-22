import { useId } from 'react';
import wordmark from '../assets/wordmark.png';

// The iSteer triangle mark, drawn as vector so it stays sharp at any size.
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

export function Wordmark({ className, style }) {
  return <img className={className} style={style} src={wordmark} alt="iSteer" draggable="false" />;
}

export function Logo({ size = 26 }) {
  return (
    <span className="brand-logo" aria-label="iSteer">
      <Mark style={{ height: size + 4, width: 'auto' }} title="" />
      <Wordmark style={{ height: size, width: 'auto' }} />
    </span>
  );
}
