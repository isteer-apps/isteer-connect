import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, ChevronsLeft, ChevronsRight, Inbox as InboxIc, LayoutDashboard, LogOut, Menu, Settings as SettingsIc, Users, UsersRound } from 'lucide-react';
import { useAuth } from '@shared/auth';
import { LoginScreen } from '@shared/Login';
import { VERSION } from '@shared/api';
import { AdminProvider, useAdmin } from './state';
import { registerServiceWorker } from '@shared/push';
import { Avatar, BrandLockup, Dropdown, Mark } from '@shared/ui';
import Dashboard from './pages/Dashboard';
import People from './pages/People';
import Person from './pages/Person';
import Insights from './pages/Insights';
import Groups from './pages/Groups';
import Inbox from './pages/Inbox';
import Settings from './pages/Settings';

export default function App() {
  const auth = useAuth();
  const nav = useNavigate();
  useEffect(() => { registerServiceWorker((path) => nav(path)); }, [nav]);
  if (auth.status === 'loading') return <Splash />;
  if (auth.status === 'error') return <Splash error={auth.error} onRetry={auth.retry} />;
  if (auth.status !== 'in') return <LoginScreen blocked={auth.error} />;
  return <AdminProvider><Shell /></AdminProvider>;
}

function Splash({ error, onRetry }) {
  return (
    <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="col" style={{ alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <Mark animate style={{ width: 64, height: 'auto' }} title="" />
        {error ? <><p className="muted" style={{ maxWidth: 320 }}>{error}</p><button className="btn soft" onClick={onRetry}>Try again</button></> : <p className="muted small">Loading…</p>}
      </div>
    </div>
  );
}

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/people', label: 'People', icon: Users },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/groups', label: 'Groups', icon: UsersRound },
  { to: '/inbox', label: 'Inbox', icon: InboxIc, badge: true },
  { to: '/settings', label: 'Settings', icon: SettingsIc }
];

function Shell() {
  const auth = useAuth();
  const { unread, reloadUnread } = useAdmin();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('pulse.admin.sidebar') === 'collapsed'; } catch { return false; } });
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { try { localStorage.setItem('pulse.admin.sidebar', collapsed ? 'collapsed' : 'open'); } catch { /* ignore */ } }, [collapsed]);
  useEffect(() => { setDrawer(false); reloadUnread(); }, [loc.pathname, reloadUnread]);

  return (
    <div className={'admin ' + (collapsed ? 'collapsed' : '')}>
      <aside className={'sidebar ' + (drawer ? 'open' : '')}>
        <div className="side-top">
          {collapsed ? <Mark style={{ height: 30, width: 'auto' }} title="iSteer Pulse" /> : <BrandLockup size={22} sub="Pulse" />}
        </div>
        <nav className="side-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="side-link" title={collapsed ? n.label : undefined}>
              <n.icon size={19} />
              <span className="side-label">{n.label}</span>
              {n.badge && unread > 0 && <span className="side-badge">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-bottom">
          <button className="side-link collapse-btn" onClick={() => setCollapsed((c) => !c)} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronsRight size={19} /> : <ChevronsLeft size={19} />}<span className="side-label">Collapse</span>
          </button>
          <Dropdown align="left" trigger={({ toggle }) => (
            <button className="side-user" onClick={toggle} title={auth.user.name}>
              <Avatar person={auth.user} size={32} />
              <span className="side-label grow" style={{ textAlign: 'left', minWidth: 0 }}>
                <span className="bold ellipsis" style={{ display: 'block', fontSize: 13.5 }}>{auth.user.name}</span>
                <span className="tiny muted ellipsis" style={{ display: 'block' }}>Admin · v{VERSION}</span>
              </span>
            </button>
          )}>
            <button onClick={auth.logout}><LogOut size={16} />Sign out</button>
          </Dropdown>
        </div>
      </aside>
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <div className="main">
        <header className="mobile-bar">
          <button className="icon-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={22} /></button>
          <BrandLockup size={20} sub="Pulse Admin" />
          <span style={{ width: 38 }} />
        </header>
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/people" element={<People />} />
            <Route path="/people/:id" element={<Person />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/inbox" element={<Inbox />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
