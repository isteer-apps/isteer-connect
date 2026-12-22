import { useEffect, useRef } from 'react';
import { Mark } from './Logo';
import { BRAND } from '../config/brand';
import worldDots from '../assets/world-dots.svg';
import worldPins from '../assets/world-pins.json';

/** Soft moving network of dots and lines. Decorative: pauses when the tab is hidden, still for reduced motion. */
function NetworkLines({ density = 0.00009 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return undefined;
    const ctx = c.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, pts = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const r = c.getBoundingClientRect(); w = r.width; h = r.height;
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(18, Math.min(70, Math.round(w * h * density)));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25 }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const max = Math.min(170, Math.max(110, w / 6));
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!reduce) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < max) { ctx.strokeStyle = `rgba(255,255,255,${(1 - d / max) * 0.35})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduce && !document.hidden) raf = requestAnimationFrame(draw);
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
          <div key={k} className="pin fade-up" style={{ left: `${(worldPins.pins[k].x / vw) * 100}%`, top: `${(worldPins.pins[k].y / vh) * 100}%`, animationDelay: `${0.9 + i * 0.25}s` }}>
            <i /><span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The big brand panel beside the login and sign-up forms (laptop only). */
export default function AuthArt() {
  return (
    <div className="auth-art">
      <NetworkLines />
      <div className="hero">
        <div className="lockup fade-up">
          <Mark animate />
          <div className="word">iSteer<small>Connect</small></div>
        </div>
        <p className="lead fade-up" style={{ animationDelay: '.25s' }}>Our people, communities and moments — in one place. Share notices, chat in communities, post stories and celebrate every milestone.</p>
        <p className="tag fade-up" style={{ animationDelay: '.4s' }}>{BRAND.tagline}</p>
      </div>
      <WorldMap />
    </div>
  );
}
