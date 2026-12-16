import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Home, Users, Plus, CircleDashed, User, Megaphone, Search, Bell, Shield, MessageCircle, Settings, LogOut } from 'lucide-react';
import { Logo } from './Logo';
import Avatar from './Avatar';
import { CommunityIcon } from './Bits';
import { useAuth } from '../state/auth';
import { api } from '../api/client';
import CreateMenu from './CreateMenu';
import InstallBanner from './InstallBanner';

export default function AppShell() {
  const { user, isAdmin, unread, signOut } = useAuth();
  const [mine, setMine] = useState([]);
  const [create, setCreate] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    api('/communities?mine=true').then((list) => setMine(list.filter((c) => c.type !== 'GLOBAL'))).catch(() => {});
  }, [loc.pathname === '/communities']);

  useEffect(() => {
    const onMsg = (e) => { if (e.data?.type === 'navigate') { const u = new URL(e.data.url); nav(u.pathname + u.search); } };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, [nav]);

  const hideBottom = /^\/(c\/[^/]+\/(messages|thread)|dm\/)/.test(loc.pathname);

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div style={{ padding: '0 10px 4px' }}><Logo size={24} /></div>
        <nav>
          <NavLink to="/" end className="side-link"><Home size={20} />Home</NavLink>
          <NavLink to="/stories" className="side-link"><CircleDashed size={20} />Stories</NavLink>
          <NavLink to="/c/global" className="side-link"><Megaphone size={20} />iSteer Global</NavLink>
          <NavLink to="/messages" className="side-link"><MessageCircle size={20} />Messages{unread.dms > 0 && <span className="count" style={{ marginLeft: 'auto' }}>{unread.dms}</span>}</NavLink>
          <NavLink to="/people" className="side-link"><Users size={20} />People</NavLink>
          <NavLink to="/notifications" className="side-link"><Bell size={20} />Notifications{unread.notifications > 0 && <span className="count" style={{ marginLeft: 'auto' }}>{unread.notifications}</span>}</NavLink>
        </nav>
        <div className="col" style={{ gap: 2 }}>
          <div className="row" style={{ justifyContent: 'space-between', paddingRight: 4 }}>
            <span className="side-label">Communities</span>
            <NavLink to="/communities" className="xs bold">All</NavLink>
          </div>
          {mine.map((c) => (
            <NavLink key={c.id} to={`/c/${c.slug}`} className="side-link" style={{ height: 40 }}>
              <CommunityIcon c={c} size={26} radius={7} /><span className="ellipsis grow">{c.name}</span>
            </NavLink>
          ))}
          <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start', color: 'var(--brand)', marginTop: 2 }} onClick={() => nav('/communities/new')}>
            <Plus size={16} />Create community
          </button>
        </div>
        <div className="spacer" />
        {isAdmin && <NavLink to="/admin" className="side-link" style={{ background: 'var(--ink)', color: '#fff' }}><Shield size={18} />Admin panel</NavLink>}
        <div className="row" style={{ padding: '6px 6px 0' }}>
          <NavLink to={`/u/${user.username}`} className="row grow" style={{ color: 'var(--ink)', minWidth: 0 }}>
            <Avatar user={user} size={36} />
            <span className="col grow" style={{ gap: 0 }}><span className="small bold ellipsis">{user.fullName}</span><span className="xs muted ellipsis">@{user.username}</span></span>
          </NavLink>
          <NavLink to="/settings" className="icon-btn" aria-label="Settings"><Settings size={19} /></NavLink>
        </div>
      </aside>

      <div className="main">
        <div className="desktop-topbar">
          <form className="search-pill" onSubmit={(e) => { e.preventDefault(); nav(`/people?q=${encodeURIComponent(q)}`); }} role="search">
            <Search size={18} /><label htmlFor="gsearch" className="sr-only">Search</label>
            <input id="gsearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people and communities" />
          </form>
          <div className="spacer" />
          <button className="btn btn-primary btn-sm" onClick={() => setCreate(true)}><Plus size={16} />Create</button>
          <NavLink to="/notifications" className="icon-btn" aria-label="Notifications"><Bell size={20} />{unread.notifications > 0 && <span className="dot">{unread.notifications}</span>}</NavLink>
          <button className="icon-btn" aria-label="Sign out" onClick={signOut}><LogOut size={19} /></button>
        </div>
        <InstallBanner />
        <Outlet context={{ openCreate: () => setCreate(true) }} />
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
      {create && <CreateMenu onClose={() => setCreate(false)} />}
    </div>
  );
}
