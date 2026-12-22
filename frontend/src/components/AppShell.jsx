import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Home, Users, Plus, CircleDashed, User, Megaphone, Search, Bell, Shield, MessageCircle, LogOut, PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import { Logo } from './Logo';
import Avatar from './Avatar';
import { CommunityIcon } from './Bits';
import { useAuth } from '../state/auth';
import { api } from '../api/client';
import CreateMenu from './CreateMenu';
import InstallBanner from './InstallBanner';
import { MessagesIcon } from './TopBar';
import Genie from './Genie';

const SIDEBAR_KEY = 'isteer.sidebar.collapsed';
const readCollapsed = () => { try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; } };

export default function AppShell() {
  const { user, isAdmin, unread, signOut } = useAuth();
  const [mine, setMine] = useState([]);
  const [create, setCreate] = useState(false);
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [genie, setGenie] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  // Load "my communities" once, and again only when something changes them (join, leave, create, delete).
  useEffect(() => {
    let alive = true;
    const load = () => api('/communities?mine=true').then((list) => alive && setMine(list.filter((c) => c.type !== 'GLOBAL'))).catch(() => {});
    load();
    window.addEventListener('communities:changed', load);
    return () => { alive = false; window.removeEventListener('communities:changed', load); };
  }, []);

  const toggleSidebar = () => setCollapsed((v) => {
    const n = !v; try { localStorage.setItem(SIDEBAR_KEY, n ? '1' : '0'); } catch { /* private mode */ }
    return n;
  });
  const onHome = loc.pathname === '/';

  useEffect(() => {
    const onMsg = (e) => { if (e.data?.type === 'navigate') { const u = new URL(e.data.url); nav(u.pathname + u.search); } };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, [nav]);

  const hideBottom = /^\/(c\/[^/]+\/(messages|thread)|dm\/)/.test(loc.pathname);
  const isDm = loc.pathname.startsWith('/dm/');

  return (
    <div className="shell">
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} aria-label="Main navigation">
        <div className="row side-head">
          {!collapsed && <Logo size={24} />}
          <button className="icon-btn side-toggle" onClick={toggleSidebar} aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'} title={collapsed ? 'Show sidebar' : 'Hide sidebar'} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>
        </div>
        <nav>
          <NavLink to="/" end className="side-link" title="Home"><Home size={20} /><span className="side-text">Home</span></NavLink>
          <NavLink to="/stories" className="side-link" title="Stories"><CircleDashed size={20} /><span className="side-text">Stories</span></NavLink>
          <NavLink to="/c/global" className="side-link" title="iSteer Global"><Megaphone size={20} /><span className="side-text">iSteer Global</span></NavLink>
          <NavLink to="/messages" className="side-link" title="Messages"><MessageCircle size={20} /><span className="side-text">Messages</span>{unread.dms + (unread.chats || 0) > 0 && <span className="count side-count">{unread.dms + (unread.chats || 0)}</span>}</NavLink>
          <NavLink to="/people" className="side-link" title="People"><Users size={20} /><span className="side-text">People</span></NavLink>
          <NavLink to="/notifications" className="side-link" title="Notifications"><Bell size={20} /><span className="side-text">Notifications</span>{unread.notifications > 0 && <span className="count side-count">{unread.notifications}</span>}</NavLink>
          <button className="side-link side-genie" onClick={() => setGenie(true)} title="Genie"><Sparkles size={20} /><span className="side-text">Genie</span></button>
        </nav>
        <div className="col" style={{ gap: 2 }}>
          <div className="row side-text-row" style={{ justifyContent: 'space-between', paddingRight: 4 }}>
            <span className="side-label">Communities</span>
            <NavLink to="/communities" className="xs bold">All</NavLink>
          </div>
          {mine.map((c) => (
            <NavLink key={c.id} to={`/c/${c.slug}`} className="side-link" style={{ height: 40 }} title={c.name}>
              <CommunityIcon c={c} size={26} radius={7} /><span className="ellipsis grow side-text">{c.name}</span>
            </NavLink>
          ))}
          <button className="btn btn-ghost btn-sm side-create" style={{ justifyContent: 'flex-start', color: 'var(--brand)', marginTop: 2 }} onClick={() => nav('/communities/new')} title="Create community">
            <Plus size={16} /><span className="side-text">Create community</span>
          </button>
        </div>
        <div className="spacer" />
        {isAdmin && <NavLink to="/admin" className="side-link" style={{ background: 'var(--ink)', color: '#fff' }} title="Admin panel"><Shield size={18} /><span className="side-text">Admin panel</span></NavLink>}
        <NavLink to={`/u/${user.username}`} className="row side-me" style={{ color: 'var(--ink)', minWidth: 0 }} title="Your profile">
          <Avatar user={user} size={36} />
          <span className="col grow side-text" style={{ gap: 0, minWidth: 0 }}><span className="small bold ellipsis">{user.fullName}</span><span className="xs muted ellipsis">@{user.username}</span></span>
        </NavLink>
      </aside>

      <div className="main">
        <div className="desktop-topbar">
          {onHome && (
            <form className="search-pill" onSubmit={(e) => { e.preventDefault(); nav(`/people?q=${encodeURIComponent(q)}`); }} role="search">
              <Search size={18} /><label htmlFor="gsearch" className="sr-only">Search</label>
              <input id="gsearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people and communities" />
            </form>
          )}
          <div className="spacer" />
          <button className="btn btn-primary btn-sm" onClick={() => setCreate(true)}><Plus size={16} />Create</button>
          <NavLink to="/notifications" className="icon-btn" aria-label="Notifications"><Bell size={20} />{unread.notifications > 0 && <span className="dot">{unread.notifications}</span>}</NavLink>
          <MessagesIcon unread={unread} size={20} />
          <button className="icon-btn" aria-label="Sign out" onClick={signOut}><LogOut size={19} /></button>
        </div>
        {!isDm && <InstallBanner />}
        <Outlet context={{ openCreate: () => setCreate(true), openGenie: () => setGenie(true) }} />
      </div>

      {!hideBottom && (
        <nav className="bottom-nav" aria-label="Main">
          <NavLink to="/" end><Home size={23} />Home</NavLink>
          <NavLink to="/communities"><Users size={23} />Groups</NavLink>
          <button className="create" aria-label="Create" onClick={() => setCreate(true)}><Plus size={26} strokeWidth={2.4} /></button>
          <NavLink to="/stories"><CircleDashed size={23} />Stories</NavLink>
          <NavLink to={`/u/${user.username}`}><User size={23} />Profile</NavLink>
        </nav>
      )}
      {create && <CreateMenu onClose={() => setCreate(false)} onGenie={() => { setCreate(false); setGenie(true); }} />}
      {genie && <Genie onClose={() => setGenie(false)} />}
    </div>
  );
}
