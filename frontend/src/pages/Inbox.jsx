import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle, Users, Search, PenSquare, BellOff } from 'lucide-react';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import ContactAdmin from '../components/ContactAdmin';
import UserPicker from '../components/UserPicker';
import Sheet from '../components/Sheet';
import { CommunityIcon, Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { ago } from '../lib/time';
import { useAuth } from '../state/auth';

const preview = (m) => (m?.body ? m.body : m?.media?.length ? (m.media[0].mediaType === 'IMAGE' ? 'Sent a photo' : m.media[0].mediaType === 'VIDEO' ? 'Sent a video' : 'Sent a file') : '');

/** Status of my last message, like Instagram: Sent / Delivered / Seen. */
const myStatus = (m) => (m.readAt ? 'Seen' : m.deliveredAt ? 'Delivered' : 'Sent');

export default function Inbox() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'communities' ? 'communities' : 'personal';
  const { user, unread, refreshUnread } = useAuth();
  const nav = useNavigate();
  const dms = useAsync(() => api('/dm'), []);
  const chats = useAsync(() => api('/inbox/communities'), []);
  const [q, setQ] = useState('');
  const [newChat, setNewChat] = useState(false);
  const [pick, setPick] = useState([]);

  // Keep the list fresh: live events, coming back to the app, and a slow poll for community chats.
  useEffect(() => {
    const h = (e) => { const t = e.detail?.type; if (t === 'dm' || t === 'dm_status' || t === 'dm_like') dms.reload(); };
    const onFocus = () => { dms.reload(); chats.reload(); };
    window.addEventListener('isteer:event', h);
    window.addEventListener('focus', onFocus);
    const t = setInterval(() => { if (!document.hidden) chats.reload(); }, 30000);
    refreshUnread();
    return () => { window.removeEventListener('isteer:event', h); window.removeEventListener('focus', onFocus); clearInterval(t); };
  }, [dms.reload, chats.reload, refreshUnread]);

  const k = q.trim().toLowerCase();
  const people = useMemo(() => (dms.data || []).filter((c) => !k || c.user.fullName.toLowerCase().includes(k) || c.user.username.includes(k)), [dms.data, k]);
  const groups = useMemo(() => (chats.data || []).filter((c) => !k || c.community.name.toLowerCase().includes(k)), [chats.data, k]);
  const setTab = (t) => setParams(t === 'communities' ? { tab: 'communities' } : {}, { replace: true });

  return (
    <>
      <TopBar title={user.username} back right={<button className="icon-btn" aria-label="New message" onClick={() => setNewChat(true)}><PenSquare size={22} /></button>} />
      <div className="page inbox">
        <div className="row desktop-only" style={{ justifyContent: 'space-between' }}>
          <h1>Messages</h1>
          <div className="row" style={{ gap: 8 }}>
            <ContactAdmin className="btn btn-soft btn-sm" />
            <button className="btn btn-primary btn-sm" onClick={() => setNewChat(true)}><PenSquare size={16} />New message</button>
          </div>
        </div>

        <div className="input-wrap"><Search size={18} /><label htmlFor="iq" className="sr-only">Search messages</label>
          <input id="iq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" style={{ height: 42, borderRadius: 12, background: 'var(--line-2)', border: 'none' }} /></div>

        <div className="inbox-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'personal'} onClick={() => setTab('personal')}>
            Personal{unread.dms > 0 && <span className="tab-dot" aria-label={`${unread.dms} unread`} />}
          </button>
          <button role="tab" aria-selected={tab === 'communities'} onClick={() => setTab('communities')}>
            Communities{unread.chats > 0 && <span className="tab-dot" aria-label={`${unread.chats} with new messages`} />}
          </button>
        </div>

        {tab === 'personal' && (
          <div className="inbox-list" role="list">
            {dms.loading && !dms.data && <Loading />}
            {dms.data?.length === 0 && <Empty icon={MessageCircle} title="No messages yet" text="Message a colleague, or reply to a story to start a chat." action={<button className="btn btn-primary btn-sm" onClick={() => setNewChat(true)}>New message</button>} />}
            {people.map((c) => {
              const m = c.lastMessage;
              const mine = m.author.id === user.id;
              const isNew = c.unread > 0;
              return (
                <Link key={c.user.id} to={`/dm/${c.user.username}`} className={`inbox-row${isNew ? ' new' : ''}`} role="listitem">
                  <Avatar user={c.user} size={56} stone={false} />
                  <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                    <span className="inbox-name ellipsis">{c.user.fullName}</span>
                    <span className="inbox-sub ellipsis">
                      {isNew
                        ? (c.unread > 1 ? `${c.unread > 4 ? '4+' : c.unread} new messages` : `${m.storyId ? 'Replied to your story: ' : ''}${preview(m)}`)
                        : mine ? (myStatus(m) === 'Seen' ? `Seen ${ago(m.readAt)}` : `You: ${preview(m)}`) : `${m.storyId ? 'Replied to your story: ' : ''}${preview(m)}`}
                      <span className="inbox-time"> · {ago(m.createdAt)}</span>
                    </span>
                  </span>
                  {isNew && <span className="blue-dot" aria-label="Unread" />}
                </Link>
              );
            })}
            {k && dms.data?.length > 0 && people.length === 0 && <p className="small muted" style={{ padding: 16 }}>No chats match “{q}”.</p>}
          </div>
        )}

        {tab === 'communities' && (
          <div className="inbox-list" role="list">
            {chats.loading && !chats.data && <Loading />}
            {chats.data?.length === 0 && <Empty icon={Users} title="No community chats" text="Join a community to chat with its members." action={<button className="btn btn-primary btn-sm" onClick={() => nav('/communities')}>Browse communities</button>} />}
            {groups.map((c) => {
              const m = c.lastMessage;
              const isNew = c.unread > 0;
              const who = m ? (m.author?.id === user.id ? 'You' : m.author?.fullName?.split(' ')[0]) : null;
              return (
                <Link key={c.community.id} to={`/c/${c.community.slug}/messages`} className={`inbox-row${isNew ? ' new' : ''}`} role="listitem">
                  <CommunityIcon c={c.community} size={56} radius={16} />
                  <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                    <span className="inbox-name ellipsis">{c.community.name}{c.muted && <BellOff size={13} style={{ marginLeft: 6, verticalAlign: -1, color: 'var(--ink-3)' }} aria-label="Muted" />}</span>
                    <span className="inbox-sub ellipsis">
                      {!m ? 'No messages yet — say hi' : isNew && c.unread > 1 ? `${c.unread > 9 ? '9+' : c.unread} new messages` : `${who}: ${preview(m)}`}
                      {m && <span className="inbox-time"> · {ago(m.createdAt)}</span>}
                    </span>
                  </span>
                  {isNew && <span className="blue-dot" aria-label="Unread" />}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {newChat && (
        <Sheet title="New message" onClose={() => { setNewChat(false); setPick([]); }}>
          <UserPicker selected={pick} setSelected={(fn) => {
            const next = typeof fn === 'function' ? fn(pick) : fn;
            const chosen = next[next.length - 1];
            if (chosen) { setNewChat(false); setPick([]); nav(`/dm/${chosen.username}`); }
          }} excludeIds={[user.id]} />
        </Sheet>
      )}
    </>
  );
}
