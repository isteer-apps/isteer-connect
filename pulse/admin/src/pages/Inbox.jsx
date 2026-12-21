import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Inbox as InboxIc } from 'lucide-react';
import { api } from '@shared/api';
import { Thread } from '@shared/Apo';
import { useAuth } from '@shared/auth';
import { Avatar, ErrorBox, fmtDay, fmtWhen, useLoad } from '@shared/ui';
import { useAdmin } from '../state';

/** Replies to feedback and "contact admin" messages from employees. */
export default function Inbox() {
  const [params, setParams] = useSearchParams();
  const { reloadUnread } = useAdmin();
  const list = useLoad(() => api('/pulse/admin/inbox'), []);
  const u = params.get('u');
  const dd = params.get('d');
  const open = (t) => setParams(t.date ? { u: t.owner.id, d: t.date } : { u: t.owner.id });

  return (
    <div>
      <div className="ph"><div><h1>Inbox</h1><p className="sub">Messages and replies from your team.</p></div></div>
      {list.error && !list.data ? <ErrorBox error={list.error} onRetry={list.reload} /> : !list.data ? <div className="skeleton" style={{ height: 420 }} /> : list.data.length === 0 ? (
        <div className="card empty"><InboxIc size={30} /><p className="bold" style={{ color: 'var(--ink)' }}>No messages yet</p><p className="small">When someone replies to your feedback or contacts the admins, it shows up here.</p></div>
      ) : (
        <div className={'card inbox ' + (u ? 'has-conv' : '')} style={{ overflow: 'hidden' }}>
          <div className="inbox-list">
            {list.data.map((t) => {
              const on = String(t.owner.id) === u && (t.date || null) === (dd || null);
              return (
                <button key={t.owner.id + (t.date || 'g')} className={'inbox-item ' + (on ? 'on' : '')} onClick={() => open(t)}>
                  <Avatar person={t.owner} size={36} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="row between"><span className="bold small ellipsis">{t.owner.name}</span><span className="tiny muted" style={{ flex: 'none' }}>{fmtWhen(t.lastAt)}</span></span>
                    <span className="tiny" style={{ color: 'var(--brand-700)', fontWeight: 600, display: 'block' }}>{t.date ? `About ${fmtDay(t.date)}` : 'General message'}</span>
                    <span className="tiny muted ellipsis" style={{ display: 'block' }}>{t.lastFromAdmin ? 'You: ' : ''}{t.lastBody}</span>
                  </span>
                  {t.unread > 0 && <span className="un">{t.unread}</span>}
                </button>
              );
            })}
          </div>
          <div className="inbox-conv">
            {u ? <Conversation key={u + (dd || '')} userId={u} date={dd} onRead={() => { list.reload(true); reloadUnread(); }} onBack={() => setParams({})} />
              : <div className="empty" style={{ margin: 'auto' }}><InboxIc size={28} /><p className="small">Choose a conversation</p></div>}
          </div>
        </div>
      )}
    </div>
  );
}

function Conversation({ userId, date, onRead, onBack }) {
  const { user } = useAuth();
  const t = useLoad(() => api(`/pulse/admin/people/${userId}/messages${date ? `?date=${date}` : ''}`), [userId, date]);
  useEffect(() => { if (t.data) onRead(); }, [t.data?.owner?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (t.error && !t.data) return <ErrorBox error={t.error} onRetry={t.reload} />;
  if (!t.data) return <div className="skeleton" style={{ height: 260 }} />;
  return (
    <>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="Back" style={{ marginLeft: -8 }}><ArrowLeft size={19} /></button>
        <Avatar person={t.data.owner} size={36} />
        <div className="grow"><b>{t.data.owner.name}</b><div className="tiny muted">{date ? `About ${fmtDay(date)}` : 'General messages'}</div></div>
        <Link to={`/people/${userId}${date ? `?d=${date}` : ''}`} className="btn outline sm">{date ? 'Open day' : 'Profile'}</Link>
      </div>
      <Thread comments={t.data.comments} mine={(c) => c.fromAdmin && c.author.id === user.id}
        onSend={async (body) => {
          const c = await api(`/pulse/admin/people/${userId}/comments`, { method: 'POST', body: { date: date || null, body } });
          t.setData((x) => ({ ...x, comments: [...x.comments, c] }));
          onRead();
        }} />
    </>
  );
}
