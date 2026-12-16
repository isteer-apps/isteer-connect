import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Megaphone, MessageSquare, CheckCircle2, AtSign, Heart, Users, Cake } from 'lucide-react';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import { Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { ago } from '../lib/time';
import { useAuth } from '../state/auth';

const ICONS = { ANNOUNCEMENT: Megaphone, REPLY: MessageSquare, APPROVED: CheckCircle2, MENTION: AtSign, REACTION: Heart, JOIN_REQUEST: Users, COMMUNITY_REQUEST: Users, CELEBRATION: Cake, STORY_REPLY: MessageSquare, POST: Bell };

export default function Notifications() {
  const nav = useNavigate();
  const { refreshUnread } = useAuth();
  const list = useAsync(() => api('/notifications'), []);
  useEffect(() => { if (list.data) api('/notifications/read-all', { method: 'POST' }).then(refreshUnread).catch(() => {}); }, [list.data]);
  return (
    <>
      <TopBar title="Notifications" back />
      <div className="page">
        <h1 className="desktop-only">Notifications</h1>
        {list.loading && !list.data && <Loading />}
        {list.data?.length === 0 && <div className="card"><Empty icon={Bell} title="You're all caught up" /></div>}
        <div className="card" style={{ overflow: 'hidden' }}>
          {list.data?.map((n, i) => {
            const Icon = ICONS[n.type] || Bell;
            return (
              <button key={n.id} onClick={() => n.link && nav(n.link)} className="row" style={{ width: '100%', border: 'none', borderTop: i ? '1px solid var(--line-2)' : 'none', background: n.read ? '#fff' : 'var(--brand-50)', padding: 14, textAlign: 'left', alignItems: 'flex-start', gap: 12 }}>
                {n.actor ? <Avatar user={n.actor} size={42} stone={false} /> : <span className="center" style={{ width: 42, height: 42, borderRadius: 21, background: 'var(--brand)', color: '#fff', flexShrink: 0 }}><Icon size={19} /></span>}
                <span className="col grow" style={{ gap: 2 }}><span className="small"><b>{n.title}</b></span>{n.body && <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</span>}<span className="xs muted">{ago(n.createdAt)}</span></span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
