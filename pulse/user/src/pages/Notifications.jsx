import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, MessageCircle } from 'lucide-react';
import { api } from '@shared/api';
import { ErrorBox, ago, useLoad } from '@shared/ui';

export default function Notifications({ onChange }) {
  const list = useLoad(() => api('/pulse/notifications'), []);
  useEffect(() => {
    if (list.data?.some((n) => !n.read)) api('/pulse/notifications/read-all', { method: 'POST' }).then(() => onChange?.()).catch(() => {});
  }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div className="page-title"><h1>Notifications</h1></div>
      {list.error && !list.data ? <ErrorBox error={list.error} onRetry={list.reload} /> : !list.data ? <div className="skeleton" style={{ height: 200 }} /> : (
        <div className="card">
          {list.data.length === 0 ? (
            <div className="empty"><Bell size={30} /><p className="bold" style={{ color: 'var(--ink)' }}>You&apos;re all caught up</p><p className="small">Feedback from your admin and reminders show up here.</p></div>
          ) : (
            <div className="list">
              {list.data.map((n) => (
                <Link key={n.id} to={n.link || '/'} className={'list-item ' + (n.read ? '' : 'unread')}>
                  <span className="n-ic">{n.type === 'REMINDER' ? <BellRing size={18} /> : <MessageCircle size={18} />}</span>
                  <span className="grow">
                    <span className="bold" style={{ display: 'block' }}>{n.title}</span>
                    {n.body && <span className="small muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{n.body}</span>}
                    <span className="tiny muted">{ago(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="badge-dot" style={{ background: 'var(--brand)', marginTop: 6 }} />}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 10 }}>Notifications you have seen disappear after 24 hours.</p>
    </div>
  );
}
