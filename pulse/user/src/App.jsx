import { useCallback, useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Bell, CalendarDays, MessageSquare, PenLine, User } from 'lucide-react';
import { useAuth } from '@shared/auth';
import { LoginScreen } from '@shared/Login';
import { api } from '@shared/api';
import { registerServiceWorker } from '@shared/push';
import { BrandLockup, Mark } from '@shared/ui';
import Today from './pages/Today';
import History from './pages/History';
import Day from './pages/Day';
import Messages from './pages/Messages';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';

const TABS = [
  { to: '/', label: 'Today', icon: PenLine, end: true },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { to: '/profile', label: 'Profile', icon: User }
];

export default function App() {
  const auth = useAuth();
  const nav = useNavigate();
  useEffect(() => { registerServiceWorker((path) => nav(path)); }, [nav]);

  if (auth.status === 'loading') return <Splash />;
  if (auth.status === 'error') return <Splash error={auth.error} onRetry={auth.retry} />;
  if (auth.status !== 'in') return <LoginScreen blocked={auth.error} />;
  return <Shell />;
}

function Splash({ error, onRetry }) {
  return (
    <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="col" style={{ alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <Mark animate style={{ width: 64, height: 'auto' }} title="" />
        {error ? <>
          <p className="muted" style={{ maxWidth: 320 }}>{error}</p>
          <button className="btn soft" onClick={onRetry}>Try again</button>
        </> : <p className="muted small">Loading…</p>}
      </div>
    </div>
  );
}

function Shell() {
  const loc = useLocation();
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });
  const refreshCounts = useCallback(() => {
    api('/pulse/me').then((m) => setCounts({ notifications: m.unreadNotifications, messages: m.unreadMessages })).catch(() => {});
  }, []);
  useEffect(() => { refreshCounts(); }, [loc.pathname, refreshCounts]);
  useEffect(() => {
    const f = () => { if (!document.hidden) refreshCounts(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [refreshCounts]);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-in">
          <NavLink to="/" className="brand-link" aria-label="iSteer Pulse home"><BrandLockup size={24} /></NavLink>
          <nav className="toptabs" aria-label="Main">
            {TABS.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className="toptab">
                <t.icon size={18} />{t.label}
                {t.badge && counts[t.badge] > 0 && <span className="tab-badge">{counts[t.badge]}</span>}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/notifications" className="icon-btn" aria-label="Notifications">
            <Bell size={20} />
            {counts.notifications > 0 && <span className="dot">{counts.notifications > 9 ? '9+' : counts.notifications}</span>}
          </NavLink>
        </div>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Today onChange={refreshCounts} />} />
          <Route path="/calendar" element={<History />} />
          <Route path="/day/:date" element={<Day onChange={refreshCounts} />} />
          <Route path="/messages" element={<Messages onChange={refreshCounts} />} />
          <Route path="/notifications" element={<Notifications onChange={refreshCounts} />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="bottomtabs" aria-label="Main">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="btab">
            <span className="btab-ic"><t.icon size={22} />{t.badge && counts[t.badge] > 0 && <span className="tab-badge">{counts[t.badge]}</span>}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
