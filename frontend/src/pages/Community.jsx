import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bell, BellOff, Users, Plus, MessageSquare, Lock, Clock, UserPlus, Megaphone, MoreVertical, LogOut, EyeOff, Eye, Trash2, ShieldCheck, ShieldOff, Crown, UserMinus, Check, X, Sparkles } from 'lucide-react';
import PostCard from '../components/PostCard';
import Avatar from '../components/Avatar';
import Sheet from '../components/Sheet';
import StoryViewer from '../components/StoryViewer';
import ChatComposer from '../components/ChatComposer';
import MessageList from '../components/MessageList';
import UserPicker from '../components/UserPicker';
import { CommunityIcon, Empty, Loading, ErrorBox } from '../components/Bits';
import { api } from '../api/client';
import { subscribe, publish } from '../api/realtime';
import { useAsync } from '../lib/useAsync';
import { ago } from '../lib/time';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

export default function Community({ tab = 'posts' }) {
  const { slug } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const c = useAsync(() => api(`/communities/by-slug/${slug}`), [slug]);
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState(params.get('manage') === 'requests' ? 'requests' : false);
  const [menu, setMenu] = useState(false);
  const [viewer, setViewer] = useState(null);
  const com = c.data;
  const changed = () => window.dispatchEvent(new Event('communities:changed'));

  if (c.loading && !com) return <Loading />;
  if (c.error) return <ErrorBox error={c.error} onRetry={c.reload} />;

  const isGlobal = com.type === 'GLOBAL';
  const member = com.myStatus === 'APPROVED';
  const canModerate = isAdmin || com.myRole === 'OWNER' || com.myRole === 'MODERATOR';

  const join = async () => {
    try { c.setData(await api(`/communities/${com.id}/join`, { method: 'POST' })); toast('Request sent. An admin will approve it.'); } catch (e) { toast(e.message); }
  };
  const leave = async () => {
    setMenu(false);
    if (!window.confirm(`Leave ${com.name}? You'll need approval to join again.`)) return;
    try { await api(`/communities/${com.id}/leave`, { method: 'POST' }); changed(); toast(`You left ${com.name}`); nav('/communities', { replace: true }); }
    catch (e) { toast(e.message); }
  };
  const setHidden = async (hidden) => {
    setMenu(false);
    if (hidden && !window.confirm(`Hide ${com.name}? Members won't see it until you unhide it.`)) return;
    try { await api(`/admin/communities/${com.id}`, { method: 'PATCH', body: { hidden } }); changed(); toast(hidden ? 'Community hidden' : 'Community is visible again'); c.reload(); }
    catch (e) { toast(e.message); }
  };
  const remove = async () => {
    setMenu(false);
    const typed = window.prompt(`This deletes ${com.name} with all its posts, messages and members. It can't be undone.\n\nType the community name to confirm:`);
    if (typed == null) return;
    if (typed.trim().toLowerCase() !== com.name.toLowerCase()) { toast('Name did not match. Nothing was deleted.'); return; }
    try { await api(`/admin/communities/${com.id}`, { method: 'DELETE' }); changed(); toast('Community deleted'); nav('/communities', { replace: true }); }
    catch (e) { toast(e.message); }
  };
  const closeMembers = () => { setMembers(false); if (params.get('manage')) { params.delete('manage'); setParams(params, { replace: true }); } };
  const special = com.type !== 'NORMAL';
  const showMenu = !isGlobal && (member || isAdmin);
  const toggleMute = async () => {
    try { c.setData(await api(`/communities/${com.id}/mute`, { method: 'POST', body: { muted: !com.muted } })); toast(com.muted ? 'Notifications on' : 'Muted'); } catch (e) { toast(e.message); }
  };

  return (
    <>
      <div style={{ background: com.color }}>
        <div className="c-header" style={{ maxWidth: 1100, margin: '0 auto', width: '100%', paddingTop: 'calc(var(--safe-t) + 10px)' }}>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn mobile-only" style={{ color: '#fff', marginLeft: -10 }} onClick={() => nav(-1)} aria-label="Back"><ArrowLeft size={22} /></button>
            <span className="spacer" />
            {member && <button className="icon-btn" style={{ color: '#fff' }} onClick={toggleMute} aria-label={com.muted ? 'Unmute notifications' : 'Mute notifications'}>{com.muted ? <BellOff size={21} /> : <Bell size={21} />}</button>}
            {showMenu && <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setMenu(true)} aria-label="Community options"><MoreVertical size={21} /></button>}
          </div>
          <div className="row" style={{ gap: 14, alignItems: 'center' }}>
            <span className="c-icon" style={{ color: com.color }}>{isGlobal ? <Megaphone size={28} /> : com.iconUrl ? <img src={com.iconUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : com.name[0]}</span>
            <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
              <h1 style={{ color: '#fff', fontSize: 24 }}>{com.name}</h1>
              {com.description && <p className="small" style={{ color: 'rgba(255,255,255,.88)' }}>{com.description}</p>}
              {isGlobal ? (
                <span className="small bold" style={{ color: '#fff' }}>Everyone at iSteer · {com.memberCount} people</span>
              ) : (
                <button className="row" onClick={() => setMembers(true)} style={{ border: 'none', background: 'none', padding: 0, color: '#fff', gap: 8 }}>
                  <span className="row" style={{ gap: 0 }}>{com.membersPreview?.slice(0, 4).map((u, i) => <span key={u.id} style={{ marginLeft: i ? -8 : 0, border: `2px solid ${com.color}`, borderRadius: '50%', display: 'inline-flex' }}><Avatar user={u} size={24} stone={false} /></span>)}</span>
                  <span className="small bold" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{com.memberCount === 1 ? '1 member' : `${com.memberCount} members`}</span>
                </button>
              )}
            </div>
            {!member && !isGlobal && (com.myStatus === 'PENDING'
              ? <span className="badge" style={{ background: 'rgba(255,255,255,.2)', color: '#fff', height: 32 }}><Clock size={14} style={{ marginRight: 6 }} />Requested</span>
              : <button className="btn" style={{ background: '#fff', color: com.color }} onClick={join}>Join</button>)}
          </div>
          {com.stories?.length > 0 && (
            <div className="hscroll" style={{ gap: 10 }}>
              {com.stories.map((g, i) => (
                <button key={g.key} onClick={() => setViewer(i)} className="col" style={{ border: 'none', background: 'none', color: '#fff', alignItems: 'center', gap: 4, padding: 0, width: 60 }}>
                  <Avatar user={g.user} size={52} ring seen={g.allSeen} stone={false} />
                  <span className="xs ellipsis" style={{ maxWidth: 60 }}>{g.user.fullName.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          )}
          {!isGlobal && member && (
            <div className="c-tabs-light" role="tablist">
              <button role="tab" aria-selected={tab === 'posts'} onClick={() => nav(`/c/${slug}`, { replace: true })}>Posts</button>
              <button role="tab" aria-selected={tab === 'messages'} onClick={() => nav(`/c/${slug}/messages`, { replace: true })}>Messages{com.unreadMessages > 0 && tab !== 'messages' ? ` · ${com.unreadMessages}` : ''}</button>
            </div>
          )}
          {(isGlobal || !member) && <div style={{ height: 6 }} />}
        </div>
      </div>

      {com.hidden && (
        <div className="hidden-banner" role="status"><EyeOff size={16} />Hidden by an admin. Only iSteer admins can see this community.
          {isAdmin && <button className="btn btn-sm btn-secondary" onClick={() => setHidden(false)}>Unhide</button>}</div>
      )}
      {!member && !isGlobal ? (
        <div className="page"><div className="card"><Empty icon={Lock} title="Members only" text={com.myStatus === 'PENDING' ? 'Your request is with the admin. You can see posts and chat once it\'s approved.' : 'Join to see posts and chat. An admin approves every new member.'} /></div></div>
      ) : tab === 'messages' && !isGlobal ? (
        <Messages com={com} />
      ) : (
        <Posts com={com} canModerate={canModerate} onMembers={() => setMembers(true)} />
      )}

      {members && <MembersSheet com={com} canAdd={member && !isGlobal} startTab={members === 'requests' && com.canManage ? 'requests' : 'members'}
        onClose={closeMembers} onChanged={() => { c.reload(); changed(); }} />}
      {menu && (
        <Sheet title={com.name} onClose={() => setMenu(false)}>
          <div className="col" style={{ gap: 4 }}>
            {(member || isAdmin) && <button className="btn btn-ghost sheet-item" onClick={() => { setMenu(false); setMembers('members'); }}><Users size={20} />Members</button>}
            {com.canManage && <button className="btn btn-ghost sheet-item" onClick={() => { setMenu(false); setMembers('requests'); }}><UserPlus size={20} />Join requests</button>}
            {isAdmin && !special && (com.hidden
              ? <button className="btn btn-ghost sheet-item" onClick={() => setHidden(false)}><Eye size={20} />Unhide community</button>
              : <button className="btn btn-ghost sheet-item" onClick={() => setHidden(true)}><EyeOff size={20} />Hide community</button>)}
            {member && <button className="btn btn-ghost sheet-item" style={{ color: 'var(--danger)' }} onClick={leave}><LogOut size={20} />Leave community</button>}
            {isAdmin && !special && <button className="btn btn-ghost sheet-item" style={{ color: 'var(--danger)' }} onClick={remove}><Trash2 size={20} />Delete community</button>}
          </div>
        </Sheet>
      )}
      {viewer !== null && <StoryViewer groups={com.stories} startGroup={viewer} onClose={() => setViewer(null)} />}
    </>
  );
}

function Posts({ com, canModerate, onMembers }) {
  const nav = useNavigate();
  const posts = useAsync(() => api(`/communities/${com.id}/posts`), [com.id]);
  const { isAdmin } = useAuth();
  useEffect(() => subscribe(`/topic/community.${com.id}`, (e) => { if (e.type === 'post' || e.type === 'post_updated') posts.reload(); }), [com.id, posts.reload]);
  const canPost = com.type === 'GLOBAL' ? isAdmin : true;
  const update = (p) => posts.setData((d) => d.map((x) => (x.id === p.id ? p : x)));
  const upcoming = (posts.data || []).filter((p) => p.event && new Date(p.event.at) > new Date()).sort((a, b) => new Date(a.event.at) - new Date(b.event.at)).slice(0, 3);
  return (
    <div className="page wide" style={{ paddingTop: 16 }}>
     <div className="with-rail">
      <div className="content">
      {canPost && (
        <button className="card row desktop-only" style={{ padding: 12, textAlign: 'left', cursor: 'text' }} onClick={() => nav(`/compose?c=${com.slug}`)}>
          <span className="grow muted">{com.type === 'GLOBAL' ? 'Write an announcement for everyone…' : 'Share a notice, poster, circular, photos or video…'}</span>
          <span className="btn btn-primary btn-sm">Post</span>
        </button>
      )}
      {com.newMembers?.length > 0 && <NewJoiners list={com.newMembers} className="mobile-only" />}
      {posts.loading && !posts.data && <Loading />}
      {posts.data?.length === 0 && <div className="card"><Empty icon={MessageSquare} title="No posts yet" text={canPost ? 'Be the first to share something.' : 'Announcements will show up here.'} /></div>}
      {posts.data?.map((p) => <PostCard key={p.id} post={p} onChange={update} canModerate={canModerate} onDelete={() => posts.setData((d) => d.filter((x) => x.id !== p.id))} />)}
      </div>
      <aside className="rail desktop-only">
        <div className="card card-pad col">
          <h2>About</h2>
          <p className="small muted">{com.description || (com.type === 'GLOBAL' ? 'Announcements and greetings for everyone at iSteer.' : 'A community at iSteer.')}</p>
          {com.type === 'GLOBAL' && <p className="xs muted">Only admins post here. Everyone gets a notification.</p>}
        </div>
        {com.type !== 'GLOBAL' && (
          <div className="card card-pad col">
            <div className="section-head"><h2>Members · {com.memberCount}</h2><button className="btn btn-ghost btn-sm" style={{ color: 'var(--brand)' }} onClick={onMembers}>View all</button></div>
            {com.membersPreview?.map((u) => (
              <Link key={u.id} to={`/u/${u.username}`} className="row" style={{ color: 'var(--ink)' }}>
                <Avatar user={u} size={38} /><span className="col grow" style={{ gap: 0, minWidth: 0 }}><span className="small bold ellipsis">{u.fullName}</span><span className="xs muted ellipsis">{u.designation || '@' + u.username}</span></span>
              </Link>
            ))}
          </div>
        )}
        {com.newMembers?.length > 0 && <NewJoiners list={com.newMembers} />}
        {upcoming.length > 0 && (
          <div className="card card-pad col">
            <h2>Upcoming</h2>
            {upcoming.map((e) => (
              <div key={e.id} className="row" style={{ alignItems: 'flex-start' }}>
                <span className="col center" style={{ width: 46, height: 50, borderRadius: 10, background: 'var(--brand-50)', gap: 0, flexShrink: 0 }}>
                  <span className="xs bold" style={{ color: 'var(--brand)' }}>{new Date(e.event.at).toLocaleString('en', { month: 'short' }).toUpperCase()}</span><b style={{ fontSize: 18 }}>{new Date(e.event.at).getDate()}</b>
                </span>
                <span className="col grow" style={{ gap: 1 }}><span className="small bold">{e.title || e.body?.slice(0, 40)}</span><span className="xs muted">{e.event.going} going{e.event.place ? ` · ${e.event.place}` : ''}</span></span>
              </div>
            ))}
          </div>
        )}
      </aside>
     </div>
      {canPost && <button className="fab mobile-only" style={{ background: com.color }} onClick={() => nav(`/compose?c=${com.slug}`)}><Plus size={20} strokeWidth={2.4} />New post</button>}
    </div>
  );
}

function Messages({ com }) {
  const [items, setItems] = useState(null);
  const [threads, setThreads] = useState([]);
  const [typing, setTyping] = useState(null);
  const [more, setMore] = useState(true);
  const bottomRef = useRef();
  const { user } = useAuth();
  const typingTimer = useRef();

  const load = useCallback(async () => {
    const [msgs, th] = await Promise.all([api(`/communities/${com.id}/messages`), api(`/communities/${com.id}/threads?limit=3`)]);
    setItems(msgs.reverse()); setThreads(th); setMore(msgs.length >= 50);
    api(`/communities/${com.id}/read`, { method: 'POST' }).catch(() => {});
    setTimeout(() => bottomRef.current?.scrollIntoView(), 30);
  }, [com.id]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => subscribe(`/topic/community.${com.id}`, (e) => {
    if (e.type === 'message') {
      setItems((x) => (x && !x.some((m) => m.id === e.message.id) ? [...x, e.message] : x));
      setTyping(null);
      const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 300;
      if (nearBottom || e.message.author.id === user.id) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
    }
    if (e.type === 'thread_reply') api(`/communities/${com.id}/threads?limit=3`).then(setThreads).catch(() => {});
    if (e.type === 'typing' && e.user.id !== user.id) {
      setTyping(e.user); clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setTyping(null), 4000);
    }
  }), [com.id, user.id]);

  const older = async () => {
    const before = items[0]?.id;
    const msgs = await api(`/communities/${com.id}/messages?before=${before}`);
    setItems((x) => [...msgs.reverse(), ...x]); setMore(msgs.length >= 50);
  };
  const send = async ({ body, media }) => {
    const m = await api(`/communities/${com.id}/messages`, { method: 'POST', body: { body, media } });
    setItems((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
  };

  if (!items) return <Loading />;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, maxWidth: 820, width: '100%', margin: '0 auto' }}>
      <div style={{ flex: 1 }}>
        {threads.length > 0 && (
          <div className="col" style={{ padding: '14px 14px 0', gap: 10 }}>
            {threads.map((t) => (
              <Link key={t.post.id} to={`/c/${com.slug}/thread/${t.post.id}`} className="thread-card">
                <span className="row xs bold" style={{ color: 'var(--brand)', letterSpacing: '.06em', gap: 6 }}><MessageSquare size={14} />THREAD · {t.replyCount} {t.replyCount === 1 ? 'REPLY' : 'REPLIES'}</span>
                <span className="row" style={{ background: 'var(--bg)', borderRadius: 10, padding: 10, gap: 10 }}>
                  {t.post.media?.[0]?.mediaType === 'IMAGE' && <img src={t.post.media[0].url} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8 }} />}
                  <span className="col grow" style={{ gap: 1, minWidth: 0 }}><span className="small bold ellipsis">{t.post.title || t.post.body?.slice(0, 80) || 'Post'}</span><span className="xs muted">{t.post.author?.fullName} · {ago(t.post.createdAt)}</span></span>
                </span>
                <div className="thread-replies">
                  {t.lastReplies.map((r) => (
                    <div key={r.id} className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <Avatar user={r.author} size={26} stone={false} />
                      <span className="col" style={{ gap: 1 }}><span className="xs bold">{r.author.fullName} <span className="muted" style={{ fontWeight: 400 }}>· {ago(r.createdAt)}</span></span><span className="small">{r.body || 'Sent an attachment'}</span></span>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        )}
        {more && items.length > 0 && <div className="center" style={{ paddingTop: 12 }}><button className="btn btn-secondary btn-sm" onClick={older}>Load earlier messages</button></div>}
        {items.length === 0 && threads.length === 0 && <Empty icon={MessageSquare} title="Start the conversation" text={`Say hi to ${com.name}.`} />}
        <MessageList items={items} />
        {typing && <p className="xs muted" style={{ padding: '0 16px 8px 54px' }}>{typing.fullName.split(' ')[0]} is typing…</p>}
        <div ref={bottomRef} />
      </div>
      <ChatComposer placeholder={`Message ${com.name}`} onSend={send} onTyping={() => publish(`/app/community.${com.id}.typing`, {})} />
    </div>
  );
}

const NEW_DAYS = 14;
const isNew = (at) => at && Date.now() - new Date(at).getTime() < NEW_DAYS * 864e5;
const ROLE_LABEL = { OWNER: 'Owner', MODERATOR: 'Admin' };

function NewJoiners({ list, className = '' }) {
  return (
    <div className={`card card-pad col ${className}`}>
      <div className="row" style={{ gap: 8 }}><Sparkles size={18} style={{ color: 'var(--brand)' }} /><h2>New joiners</h2><span className="xs muted">last {NEW_DAYS} days</span></div>
      <div className="hscroll" style={{ gap: 12 }}>
        {list.map((m) => (
          <Link key={m.user.id} to={`/u/${m.user.username}`} className="col" style={{ alignItems: 'center', gap: 4, width: 64, color: 'var(--ink)' }}>
            <Avatar user={m.user} size={48} />
            <span className="xs bold ellipsis" style={{ maxWidth: 64 }}>{m.user.fullName.split(' ')[0]}</span>
            <span className="xs muted">{ago(m.joinedAt)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function MembersSheet({ com, canAdd, startTab = 'members', onClose, onChanged }) {
  const { user: me, isAdmin } = useAuth();
  const list = useAsync(() => api(`/communities/${com.id}/members`), [com.id]);
  const requests = useAsync(() => (com.canManage ? api(`/communities/${com.id}/requests`) : Promise.resolve([])), [com.id, com.canManage]);
  const [tab, setTab] = useState(startTab);
  const [adding, setAdding] = useState(false);
  const [sel, setSel] = useState([]);
  const [acting, setActing] = useState(null); // member whose menu is open
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const myRole = list.data?.find((m) => m.user.id === me.id)?.role;
  const iAmOwner = isAdmin || myRole === 'OWNER';

  const add = async () => {
    try {
      await api(`/communities/${com.id}/members`, { method: 'POST', body: { userIds: sel.map((u) => u.id) } });
      toast(com.canManage ? 'Added. Approve them under Join requests.' : 'Sent to the community admins for approval');
      setAdding(false); setSel([]); requests.reload();
    } catch (e) { toast(e.message); }
  };
  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); toast(ok); list.reload(); requests.reload(); onChanged?.(); setActing(null); }
    catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  const setRole = (m, role, ok) => run(() => api(`/communities/${com.id}/members/${m.user.id}`, { method: 'PATCH', body: { role } }), ok);
  const kick = (m) => {
    if (!window.confirm(`Remove ${m.user.fullName} from ${com.name}?`)) return;
    run(() => api(`/communities/${com.id}/members/${m.user.id}`, { method: 'DELETE' }), `${m.user.fullName.split(' ')[0]} was removed`);
  };
  const decide = (r, approve) => run(() => api(`/communities/${com.id}/requests/${r.user.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST' }),
    approve ? `${r.user.fullName.split(' ')[0]} can now see ${com.name}` : 'Request declined');
  const makeOwner = (m) => {
    if (!window.confirm(`Make ${m.user.fullName} the owner of ${com.name}? You will become an admin.`)) return;
    setRole(m, 'OWNER', `${m.user.fullName.split(' ')[0]} is now the owner`);
  };
  const canAct = (m) => com.canManage && m.user.id !== me.id && m.role !== 'OWNER' && (m.role !== 'MODERATOR' || iAmOwner);
  const pending = requests.data?.length || 0;

  return (
    <>
    <Sheet title={adding ? 'Add members' : com.name} onClose={acting ? undefined : onClose}>
      {adding ? (
        <div className="col">
          <UserPicker selected={sel} setSelected={setSel} excludeIds={(list.data || []).map((m) => m.user.id)} />
          <div className="row"><button className="btn btn-secondary grow" onClick={() => setAdding(false)}>Cancel</button><button className="btn btn-primary grow" disabled={!sel.length} onClick={add}>Add {sel.length || ''}</button></div>
        </div>
      ) : (
        <div className="col">
          {com.canManage && (
            <div className="seg" role="tablist">
              <button role="tab" aria-selected={tab === 'members'} onClick={() => setTab('members')}>Members · {com.memberCount}</button>
              <button role="tab" aria-selected={tab === 'requests'} onClick={() => setTab('requests')}>Requests{pending ? ` · ${pending}` : ''}</button>
            </div>
          )}
          {tab === 'members' && (
            <>
              {canAdd && <button className="btn btn-soft" onClick={() => setAdding(true)}><UserPlus size={18} />Add people</button>}
              {list.loading && !list.data && <Loading />}
              {list.data?.map((m) => (
                <div key={m.user.id} className="row">
                  <Link to={`/u/${m.user.username}`} onClick={onClose} className="row grow" style={{ color: 'var(--ink)', minWidth: 0 }}>
                    <Avatar user={m.user} size={42} />
                    <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
                      <span className="small bold ellipsis">{m.user.fullName}{m.user.id === me.id ? ' (you)' : ''}</span>
                      <span className="xs muted ellipsis">{m.user.designation || '@' + m.user.username}</span>
                    </span>
                  </Link>
                  {isNew(m.joinedAt) && m.role === 'MEMBER' && <span className="badge badge-new">New</span>}
                  {ROLE_LABEL[m.role] && <span className={`badge ${m.role === 'OWNER' ? 'badge-owner' : 'badge-brand'}`}>{ROLE_LABEL[m.role]}</span>}
                  {canAct(m) && <button className="icon-btn" aria-label={`Options for ${m.user.fullName}`} onClick={() => setActing(m)}><MoreVertical size={18} /></button>}
                </div>
              ))}
            </>
          )}
          {tab === 'requests' && (
            <>
              {requests.loading && !requests.data && <Loading />}
              {requests.data?.length === 0 && <Empty icon={UserPlus} text="No one is waiting to join." />}
              {requests.data?.map((r) => (
                <div key={r.user.id} className="row">
                  <Avatar user={r.user} size={42} />
                  <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
                    <span className="small bold ellipsis">{r.user.fullName}</span>
                    <span className="xs muted ellipsis">{r.addedBy ? `Added by ${r.addedBy.fullName}` : 'Asked to join'} · {ago(r.requestedAt)}</span>
                  </span>
                  <button className="icon-btn" disabled={busy} aria-label={`Decline ${r.user.fullName}`} onClick={() => decide(r, false)}><X size={19} /></button>
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(r, true)}><Check size={16} />Approve</button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </Sheet>
      {acting && (
        <Sheet title={acting.user.fullName} onClose={() => setActing(null)}>
          <div className="col" style={{ gap: 4 }}>
            {acting.role === 'MEMBER' && <button className="btn btn-ghost sheet-item" disabled={busy} onClick={() => setRole(acting, 'MODERATOR', `${acting.user.fullName.split(' ')[0]} is now an admin`)}><ShieldCheck size={20} />Make community admin</button>}
            {acting.role === 'MODERATOR' && <button className="btn btn-ghost sheet-item" disabled={busy} onClick={() => setRole(acting, 'MEMBER', 'Admin rights removed')}><ShieldOff size={20} />Remove as admin</button>}
            {iAmOwner && <button className="btn btn-ghost sheet-item" disabled={busy} onClick={() => makeOwner(acting)}><Crown size={20} />Make owner</button>}
            <button className="btn btn-ghost sheet-item" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => kick(acting)}><UserMinus size={20} />Remove from community</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
