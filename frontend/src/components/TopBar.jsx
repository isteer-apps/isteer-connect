import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Bell, Search, Sparkles } from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../state/auth';

/** Phone-only header. Laptop uses the shared desktop top bar in AppShell. */
export default function TopBar({ title, back, right, brand = false, always = false }) {
  const nav = useNavigate();
  const { unread } = useAuth();
  const ctx = useOutletContext();
  return (
    <header className={`topbar ${always ? '' : 'mobile-only'}`}>
      {back && <button className="icon-btn" onClick={() => (window.history.length > 1 ? nav(-1) : nav(back === true ? '/' : back))} aria-label="Back" style={{ marginLeft: -8 }}><ArrowLeft size={22} /></button>}
      {brand ? <Logo size={22} /> : <h1 className="grow ellipsis" style={{ fontSize: 20 }}>{title}</h1>}
      {brand && <span className="spacer" />}
      {right ?? (brand && (
        <>
          {ctx?.openGenie && <button className="icon-btn" aria-label="Ask Genie" onClick={ctx.openGenie} style={{ color: '#8B5CF6' }}><Sparkles size={22} /></button>}
          <Link to="/people" className="icon-btn" aria-label="Search"><Search size={22} /></Link>
          <Link to="/notifications" className="icon-btn" aria-label={`Notifications${unread.notifications ? `, ${unread.notifications} new` : ''}`}>
            <Bell size={22} />{unread.notifications > 0 && <span className="dot">{unread.notifications > 9 ? '9+' : unread.notifications}</span>}
          </Link>
        </>
      ))}
    </header>
  );
}
