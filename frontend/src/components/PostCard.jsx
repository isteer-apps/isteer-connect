import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageSquare, MoreHorizontal, Pin, CalendarDays, MapPin, SmilePlus, Trash2, Flag, Megaphone } from 'lucide-react';
import Avatar from './Avatar';
import MediaGrid from './MediaGrid';
import { CommunityIcon } from './Bits';
import Sheet from './Sheet';
import { api } from '../api/client';
import { ago, eventDate } from '../lib/time';
import { REACTIONS } from '../config/brand';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

const KIND_LABEL = { NOTICE: 'Notice', POSTER: 'Poster', CIRCULAR: 'Circular', EVENT: 'Event', ANNOUNCEMENT: 'Announcement' };

export default function PostCard({ post, onChange, onDelete, showCommunity = false, canModerate = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [tray, setTray] = useState(false);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);

  const react = async (type) => {
    setTray(false);
    const prev = post;
    const counts = { ...post.reactions };
    if (post.myReaction) counts[post.myReaction] = Math.max(0, (counts[post.myReaction] || 1) - 1);
    const next = post.myReaction === type ? null : type;
    if (next) counts[next] = (counts[next] || 0) + 1;
    onChange?.({ ...post, reactions: counts, myReaction: next });
    try { const p = await api(`/posts/${post.id}/reactions`, { method: 'POST', body: { type } }); onChange?.(p); }
    catch (e) { onChange?.(prev); toast(e.message); }
  };
  const rsvp = async (going) => {
    try { onChange?.(await api(`/posts/${post.id}/rsvp`, { method: 'POST', body: { going } })); } catch (e) { toast(e.message); }
  };
  const pin = async () => { setMenu(false); try { onChange?.(await api(`/posts/${post.id}/pin`, { method: 'POST', body: { pinned: !post.pinned } })); } catch (e) { toast(e.message); } };
  const del = async () => {
    setMenu(false);
    if (!window.confirm('Delete this post for everyone?')) return;
    try { await api(`/posts/${post.id}`, { method: 'DELETE' }); onDelete?.(post); toast('Post deleted'); } catch (e) { toast(e.message); }
  };

  const top = Object.entries(post.reactions || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const mine = post.author?.id === user.id;
  const author = post.author;
  const isGlobal = post.communityType === 'GLOBAL';

  return (
    <article className="post">
      <div className="post-head">
        {author ? <Link to={`/u/${author.username}`}><Avatar user={author} size={42} /></Link>
          : <span className="center" style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--brand)', color: '#fff' }}><Megaphone size={20} /></span>}
        <div className="col grow" style={{ gap: 1 }}>
          <span className="small" style={{ fontWeight: 600 }}>
            {author ? <Link to={`/u/${author.username}`} style={{ color: 'var(--ink)' }}>{author.fullName}</Link> : 'iSteer'}
            {showCommunity && post.communityName && <> <span className="muted" style={{ fontWeight: 400 }}>in</span> <Link to={`/c/${post.communitySlug}`}>{post.communityName}</Link></>}
          </span>
          <span className="xs muted">
            {author?.designation ? `${author.designation} · ` : ''}{ago(post.publishedAt || post.createdAt)}
            {post.scheduled && <> · <span className="badge badge-orange">Scheduled</span></>}
          </span>
        </div>
        {post.pinned && <span className="badge badge-brand"><Pin size={12} style={{ marginRight: 4 }} />Pinned</span>}
        <button className="icon-btn" aria-label="Post options" onClick={() => setMenu(true)}><MoreHorizontal size={20} /></button>
      </div>

      {post.kind && post.kind !== 'TEXT' && !isGlobal && (
        <div style={{ padding: '0 14px 6px' }}><span className="post-kind" style={{ color: post.communityColor || 'var(--brand)' }}>{KIND_LABEL[post.kind] || post.kind}</span></div>
      )}
      {post.title && <h3 style={{ padding: '0 14px 6px', fontSize: 18 }}>{post.title}</h3>}
      {post.body && <div className="post-body">{post.body}</div>}

      {post.event && (
        <div className="event-box">
          <div className="row small" style={{ gap: 14, flexWrap: 'wrap' }}>
            <span className="row" style={{ gap: 6 }}><CalendarDays size={16} />{eventDate(post.event.at)}</span>
            {post.event.place && <span className="row" style={{ gap: 6 }}><MapPin size={16} />{post.event.place}</span>}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className={`btn btn-sm grow ${post.event.myRsvp === true ? 'btn-primary' : 'btn-secondary'}`} onClick={() => rsvp(true)}>Going · {post.event.going}</button>
            <button className={`btn btn-sm grow ${post.event.myRsvp === false ? 'btn-primary' : 'btn-secondary'}`} onClick={() => rsvp(false)}>Can't make it</button>
          </div>
        </div>
      )}

      {post.media?.length > 0 && <div style={{ marginBottom: 2 }}><MediaGrid media={post.media} /></div>}

      <div className="post-actions">
        <div style={{ position: 'relative' }}>
          <button className={`react-pill ${post.myReaction ? 'mine' : ''}`} onClick={() => (post.myReaction ? react(post.myReaction) : setTray((t) => !t))}
            onContextMenu={(e) => { e.preventDefault(); setTray(true); }} aria-label="React">
            {post.myReaction ? <span aria-hidden="true">{REACTIONS.find((r) => r.type === post.myReaction)?.emoji}</span> : <SmilePlus size={16} />}
            {post.myReaction ? REACTIONS.find((r) => r.type === post.myReaction)?.label : 'React'}
          </button>
          {tray && (
            <div className="reaction-tray" role="menu">
              {REACTIONS.map((r) => <button key={r.type} role="menuitem" aria-label={r.label} title={r.label} onClick={() => react(r.type)}>{r.emoji}</button>)}
            </div>
          )}
        </div>
        {top.length > 0 && (
          <button className="react-pill" style={{ border: 'none', background: 'transparent', paddingLeft: 4 }} onClick={() => setTray((t) => !t)} aria-label="Reactions">
            <span aria-hidden="true">{top.slice(0, 3).map(([t]) => REACTIONS.find((r) => r.type === t)?.emoji).join('')}</span>
            <span className="muted">{top.reduce((s, [, n]) => s + n, 0)}</span>
          </button>
        )}
        <span className="spacer" />
        {!isGlobal && (
          <button className="btn btn-soft btn-sm" onClick={() => nav(`/c/${post.communitySlug}/thread/${post.id}`)}>
            <MessageSquare size={16} />{post.replyCount > 0 ? `Reply · ${post.replyCount}` : 'Reply'}
          </button>
        )}
      </div>

      {menu && (
        <Sheet title="Post options" onClose={() => setMenu(false)}>
          <div className="col" style={{ gap: 4 }}>
            {showCommunity && post.communitySlug && <button className="btn btn-ghost" style={{ justifyContent: 'flex-start' }} onClick={() => nav(`/c/${post.communitySlug}`)}><CommunityIcon c={{ name: post.communityName, color: post.communityColor }} size={24} />Open {post.communityName}</button>}
            {canModerate && !isGlobal && <button className="btn btn-ghost" style={{ justifyContent: 'flex-start' }} onClick={pin}><Pin size={18} />{post.pinned ? 'Unpin post' : 'Pin to top'}</button>}
            {(mine || canModerate) && <button className="btn btn-ghost" style={{ justifyContent: 'flex-start', color: 'var(--danger)' }} onClick={del}><Trash2 size={18} />Delete post</button>}
            {!mine && <button className="btn btn-ghost" style={{ justifyContent: 'flex-start' }} onClick={() => { setMenu(false); setReport(true); }}><Flag size={18} />Report to admin</button>}
          </div>
        </Sheet>
      )}
      {report && <ReportSheet postId={post.id} onClose={() => setReport(false)} />}
    </article>
  );
}

function ReportSheet({ postId, onClose }) {
  const [reason, setReason] = useState('');
  const toast = useToast();
  const send = async () => {
    try { await api(`/posts/${postId}/report`, { method: 'POST', body: { reason } }); toast('Thanks. An admin will review it.'); onClose(); }
    catch (e) { toast(e.message); }
  };
  return (
    <Sheet title="Report post" onClose={onClose}>
      <div className="col">
        <div className="field"><label htmlFor="rr">What's wrong with it?</label>
          <textarea id="rr" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tell the admins briefly" /></div>
        <button className="btn btn-primary" disabled={reason.trim().length < 3} onClick={send}>Send report</button>
      </div>
    </Sheet>
  );
}
