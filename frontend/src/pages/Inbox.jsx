import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import { Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { ago } from '../lib/time';

export default function Inbox() {
  const list = useAsync(() => api('/dm'), []);
  return (
    <>
      <TopBar title="Messages" back />
      <div className="page">
        <h1 className="desktop-only">Messages</h1>
        {list.loading && !list.data && <Loading />}
        {list.data?.length === 0 && <div className="card"><Empty icon={MessageCircle} title="No messages yet" text="Replies to your stories and direct messages show up here." /></div>}
        <div className="card" style={{ overflow: 'hidden' }}>
          {list.data?.map((c, i) => (
            <Link key={c.user.id} to={`/dm/${c.user.username}`} className="row" style={{ padding: 12, color: 'var(--ink)', borderTop: i ? '1px solid var(--line-2)' : 'none' }}>
              <Avatar user={c.user} size={48} />
              <span className="col grow" style={{ gap: 1, minWidth: 0 }}><span className="row"><b className="small grow ellipsis">{c.user.fullName}</b><span className="xs muted">{ago(c.lastMessage.createdAt)}</span></span>
                <span className={`small ellipsis ${c.unread ? 'bold' : 'muted'}`}>{c.lastMessage.storyId ? 'Replied to a story: ' : ''}{c.lastMessage.body || 'Attachment'}</span></span>
              {c.unread > 0 && <span className="count">{c.unread}</span>}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
