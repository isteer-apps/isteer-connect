import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, CheckCheck, Heart, FileText } from 'lucide-react';
import Avatar from '../components/Avatar';
import ChatComposer from '../components/ChatComposer';
import { Loading, ErrorBox } from '../components/Bits';
import { api, fileUrl } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { clock, dayLabel } from '../lib/time';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

/** ✓ sent · ✓✓ delivered · blue ✓✓ seen (only on my own messages). */
function Ticks({ m }) {
  if (m.pending) return <span className="ticks" aria-label="Sending"><Check size={14} style={{ opacity: 0.5 }} /></span>;
  if (m.readAt) return <span className="ticks seen" aria-label="Seen"><CheckCheck size={15} /></span>;
  if (m.deliveredAt) return <span className="ticks" aria-label="Delivered"><CheckCheck size={15} /></span>;
  return <span className="ticks" aria-label="Sent"><Check size={15} /></span>;
}

function Bubble({ m, mine, onLike, likedByMe, likeCount }) {
  const lastTap = useRef(0);
  const onTouch = () => {               // double-tap to like, like Instagram
    const now = Date.now();
    if (now - lastTap.current < 300) onLike();
    lastTap.current = now;
  };
  return (
    <div className={`dm-bubble${mine ? ' me' : ''}${m.media?.length && !m.body ? ' media-only' : ''}`} onDoubleClick={onLike} onTouchEnd={onTouch}>
      {m.storyId && <span className="dm-story-tag">{mine ? 'You replied to their story' : 'Replied to your story'}</span>}
      {m.media?.map((md) => md.mediaType === 'IMAGE'
        ? <a key={md.url} href={fileUrl(md.url)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><img src={fileUrl(md.url)} alt="" loading="lazy" /></a>
        : md.mediaType === 'VIDEO' ? <video key={md.url} src={fileUrl(md.url)} controls playsInline preload="metadata" />
        : <a key={md.url} href={fileUrl(md.url)} target="_blank" rel="noreferrer" className="dm-file"><FileText size={18} /><span className="ellipsis">{md.fileName || 'File'}</span></a>)}
      {m.body && <span className="dm-text">{m.body}</span>}
      {likeCount > 0 && (
        <span className={`dm-heart${likedByMe ? ' mine' : ''}`} aria-label={`${likeCount} like${likeCount > 1 ? 's' : ''}`}>
          ❤️{likeCount > 1 ? <b>{likeCount}</b> : null}
        </span>
      )}
    </div>
  );
}

export default function Conversation() {
  const { username } = useParams();
  const nav = useNavigate();
  const { user, refreshUnread } = useAuth();
  const toast = useToast();
  const c = useAsync(() => api(`/dm/${username}`), [username]);
  const bottom = useRef();
  const [msgs, setMsgs] = useState([]);
  const otherId = c.data?.user?.id;

  useEffect(() => { if (c.data) { setMsgs(c.data.messages); refreshUnread(); } }, [c.data]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const patch = useCallback((fn) => setMsgs((list) => list.map(fn)), []);

  // Live: new messages, ticks turning blue, likes.
  useEffect(() => {
    if (!otherId) return undefined;
    const h = (e) => {
      const ev = e.detail; if (!ev) return;
      if (ev.type === 'dm' && ev.message.author.id === otherId) {
        setMsgs((list) => (list.some((x) => x.id === ev.message.id) ? list : [...list, ev.message]));
        if (!document.hidden) api(`/dm/${username}/read`, { method: 'POST' }).then(refreshUnread).catch(() => {});
      }
      if (ev.type === 'dm_status' && ev.userId === otherId) {
        patch((m) => (m.author.id !== user.id ? m
          : ev.status === 'read' ? { ...m, deliveredAt: m.deliveredAt || ev.at, readAt: m.readAt || ev.at }
          : { ...m, deliveredAt: m.deliveredAt || ev.at }));
      }
      if (ev.type === 'dm_like') patch((m) => (m.id === ev.message.id ? { ...m, likedBy: ev.message.likedBy } : m));
    };
    const onVisible = () => { if (!document.hidden) api(`/dm/${username}/read`, { method: 'POST' }).then(refreshUnread).catch(() => {}); };
    window.addEventListener('isteer:event', h);
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.removeEventListener('isteer:event', h); document.removeEventListener('visibilitychange', onVisible); };
  }, [otherId, username, user.id, patch, refreshUnread]);

  if (c.loading && !c.data) return <Loading />;
  if (c.error) return <ErrorBox error={c.error} />;
  const other = c.data.user;

  const send = async ({ body, media }) => {
    const temp = { id: `tmp-${Date.now()}`, pending: true, author: user, body, media, createdAt: new Date().toISOString(), likedBy: [] };
    setMsgs((l) => [...l, temp]);
    try {
      const m = await api(`/dm/${username}`, { method: 'POST', body: { body, media } });
      setMsgs((l) => l.map((x) => (x.id === temp.id ? m : x)));
    } catch (e) {
      setMsgs((l) => l.filter((x) => x.id !== temp.id));
      throw e;
    }
  };

  const toggleLike = async (m) => {
    if (m.pending) return;
    const on = !(m.likedBy || []).includes(user.id);
    if (on && navigator.vibrate) navigator.vibrate(10);
    patch((x) => (x.id === m.id ? { ...x, likedBy: on ? [...(x.likedBy || []), user.id] : (x.likedBy || []).filter((i) => i !== user.id) } : x));
    try {
      const r = await api(`/dm/messages/${m.id}/like`, { method: on ? 'POST' : 'DELETE' });
      patch((x) => (x.id === m.id ? { ...x, likedBy: r.likedBy } : x));
    } catch (e) { toast(e.message); }
  };

  // "Seen" goes under my latest message that was read, like Instagram.
  const lastMineIdx = msgs.map((m) => m.author.id === user.id).lastIndexOf(true);
  const lastSeenIdx = (() => { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].author.id === user.id && msgs[i].readAt) return i; return -1; })();

  let lastDay = null;
  return (
    <div className="dm-page">
      <header className="dm-head">
        <button className="icon-btn" aria-label="Back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/messages'))}><ArrowLeft size={22} /></button>
        <Link to={`/u/${other.username}`} className="row grow" style={{ color: 'var(--ink)', gap: 10, minWidth: 0 }}>
          <Avatar user={other} size={38} stone={false} />
          <span className="col" style={{ gap: 0, minWidth: 0 }}><b className="small ellipsis">{other.fullName}</b><span className="xs muted ellipsis">{other.username}</span></span>
        </Link>
      </header>

      <div className="dm-scroll">
        <div className="dm-intro">
          <Avatar user={other} size={84} stone={false} />
          <b>{other.fullName}</b>
          <span className="small muted">{other.username}{other.designation ? ` · ${other.designation}` : ''}</span>
          <Link to={`/u/${other.username}`} className="btn btn-secondary btn-sm">View profile</Link>
        </div>

        {msgs.map((m, i) => {
          const mine = m.author.id === user.id;
          const day = dayLabel(m.createdAt);
          const sep = day !== lastDay; lastDay = day;
          const prev = msgs[i - 1], next = msgs[i + 1];
          const gap = (a, b) => Math.abs(new Date(a.createdAt) - new Date(b.createdAt)) > 10 * 60000;
          const firstOfGroup = !prev || prev.author.id !== m.author.id || sep || gap(prev, m);
          const lastOfGroup = !next || next.author.id !== m.author.id || dayLabel(next.createdAt) !== day || gap(m, next);
          const likes = m.likedBy || [];
          return (
            <Fragment key={m.id}>
              {sep && <span className="dm-day">{day}</span>}
              <div className={`dm-row${mine ? ' me' : ''}${firstOfGroup ? ' first' : ''}${lastOfGroup ? ' last' : ''}`}>
                {!mine && (lastOfGroup ? <Avatar user={other} size={28} stone={false} /> : <span style={{ width: 28, flexShrink: 0 }} />)}
                <div className="dm-col">
                  <div className="dm-line">
                    <Bubble m={m} mine={mine} onLike={() => toggleLike(m)} likedByMe={likes.includes(user.id)} likeCount={likes.length} />
                    <button className={`dm-like-btn${likes.includes(user.id) ? ' on' : ''}`} aria-label={likes.includes(user.id) ? 'Unlike message' : 'Like message'} onClick={() => toggleLike(m)}>
                      <Heart size={16} fill={likes.includes(user.id) ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  {lastOfGroup && (
                    <span className="dm-meta">{clock(m.createdAt)}{mine && <Ticks m={m} />}</span>
                  )}
                  {mine && i === lastSeenIdx && i === lastMineIdx && <span className="dm-seen">Seen</span>}
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={bottom} style={{ height: 4 }} />
      </div>

      <div className="dm-composer"><ChatComposer placeholder="Message…" onSend={send} /></div>
    </div>
  );
}
