import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { MessageCircle, Trophy, CalendarDays, Briefcase, Gem, CircleDashed, Image as ImageIcon, X } from 'lucide-react';
import Sheet from '../components/Sheet';
import { APP_VERSION } from '../config/brand';
import TopBar from '../components/TopBar';
import Avatar, { Stone } from '../components/Avatar';
import StoryViewer from '../components/StoryViewer';
import { CommunityIcon, Empty, Loading, ErrorBox } from '../components/Bits';
import { api, fileUrl } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useAuth } from '../state/auth';
import { dayjs } from '../lib/time';

const STONES = [
  { tier: 'BRONZE', years: 3, name: 'Bronze', rule: '1–4 years' },
  { tier: 'SILVER', years: 5, name: 'Silver', rule: '5 years' },
  { tier: 'GOLD', years: 7, name: 'Gold', rule: 'More than 5' },
  { tier: 'DIAMOND', name: 'Diamond', rule: 'Founding member' }
];

export default function Profile() {
  const { username } = useParams();
  const { user: me } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const p = useAsync(() => api(`/users/${username}`), [username]);
  const ach = useAsync(() => api(`/users/${username}/achievements`), [username]);
  const [viewer, setViewer] = useState(null);
  const [picMenu, setPicMenu] = useState(false);
  const [bigPic, setBigPic] = useState(false);
  const achRef = useRef();
  useEffect(() => { if (loc.hash === '#achievements' && ach.data) setTimeout(() => achRef.current?.scrollIntoView({ behavior: 'smooth' }), 100); }, [loc.hash, ach.data]);

  if (p.loading && !p.data) return <Loading />;
  if (p.error) return <ErrorBox error={p.error} onRetry={p.reload} />;
  const u = p.data;
  const mine = u.id === me.id;

  const openActive = async () => {
    const g = await api(`/users/${u.username}/stories`);
    if (g?.stories?.length) setViewer({ groups: [g], start: 0 });
  };
  // Tap on the photo: story + photo -> ask; only one of them -> open it; nothing -> do nothing.
  const onAvatar = () => {
    if (u.hasActiveStory && u.avatarUrl) setPicMenu(true);
    else if (u.hasActiveStory) openActive();
    else if (u.avatarUrl) setBigPic(true);
  };
  const openAchievement = (idx) => {
    const list = ach.data;
    setViewer({ groups: [{ key: 'ach', kind: 'USER', user: u, stories: list.slice(idx).concat(list.slice(0, idx)).map((s) => ({ ...s, seen: true })) }], start: 0, archive: true });
  };

  return (
    <>
      <TopBar title={mine ? 'Profile' : u.fullName} back={!mine} right={mine ? <span /> : undefined} />
      <div className="page">
        <section className="profile-head">
          <div style={{ position: 'relative' }}>
            <Avatar user={u} size={116} ring={u.hasActiveStory} seen={false} stone onClick={u.hasActiveStory || u.avatarUrl ? onAvatar : undefined} />
          </div>
          <div className="col" style={{ alignItems: 'center', gap: 4 }}>
            <h1>{u.fullName}</h1>
            <span className="muted">@{u.username}{u.designation ? ` · ${u.designation}` : ''}</span>
            {u.founder && <span className="founder-band" style={{ marginTop: 6 }}><Stone stone={{ tier: 'DIAMOND' }} size={22} framed={false} />Founding member of iSteer</span>}
            <span className="row small muted" style={{ gap: 14, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              {u.team && <span className="row" style={{ gap: 5 }}><Briefcase size={14} />{u.team}</span>}
              {u.joinedOn && <span className="row" style={{ gap: 5 }}><CalendarDays size={14} />Joined {dayjs(u.joinedOn).format('MMM YYYY')}{u.stone?.years ? ` · ${u.stone.years} ${u.stone.years === 1 ? 'year' : 'years'} at iSteer` : ''}</span>}
            </span>
            {u.bio && <p style={{ marginTop: 6, maxWidth: 480 }}>{u.bio}</p>}
          </div>
          <div className="stats">
            <div><b>{u.counts.communities}</b><span className="xs muted">Communities</span></div>
            <div><b>{u.counts.achievements}</b><span className="xs muted">Achievements</span></div>
            <div><b>{u.counts.posts}</b><span className="xs muted">Posts</span></div>
          </div>
          {mine
            ? <button className="btn btn-secondary btn-block" onClick={() => nav('/settings')}>Edit profile</button>
            : <button className="btn btn-primary btn-block" onClick={() => nav(`/dm/${u.username}`)}><MessageCircle size={18} />Message</button>}
        </section>

        <section className="section" ref={achRef} id="achievements">
          <div className="section-head"><h2>Achievements</h2><span className="xs muted">Stories saved after 24 hours</span></div>
          {ach.data?.length === 0 && <div className="card"><Empty icon={Trophy} text={mine ? 'Your stories land here after 24 hours.' : 'No achievements yet.'} /></div>}
          <div className="ach-grid">
            {ach.data?.map((s, i) => (
              <button key={s.id} className="story-tile ach" onClick={() => openAchievement(i)} style={{ background: s.mediaType === 'TEXT' ? s.bgColor : '#12354A' }} aria-label="Open achievement">
                {s.mediaType === 'IMAGE' && <img className="bg" src={fileUrl(s.mediaUrl)} alt="" loading="lazy" />}
                {s.mediaType === 'VIDEO' && <video className="bg" src={fileUrl(s.mediaUrl) + '#t=0.5'} muted playsInline preload="metadata" />}
                <span />
                {s.mediaType === 'TEXT' && <span className="tile-text" style={{ fontSize: 13, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{s.text}</span>}
                <span className="xs bold">{dayjs(s.createdAt).format('D MMM YYYY')}</span>
              </button>
            ))}
          </div>
        </section>

        {u.communities?.length > 0 && (
          <section className="section"><h2>Communities</h2>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {u.communities.map((c) => <Link key={c.id} to={`/c/${c.slug}`} className="chip" style={{ height: 38 }}><CommunityIcon c={c} size={22} radius={6} />{c.name}</Link>)}
            </div></section>
        )}

        {mine && (
          <section className="card card-pad col">
            <div className="row"><Gem size={18} style={{ color: 'var(--brand)' }} /><h2>Tenure stones</h2></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              {STONES.map((s) => (
                <div key={s.tier} className="col" style={{ alignItems: 'center', gap: 6, textAlign: 'center' }}>
                  <Stone stone={s} size={40} framed={false} />
                  <span className="small bold">{s.name}</span><span className="xs muted">{s.rule}</span>
                </div>
              ))}
            </div>
            <p className="xs muted">Your stone updates automatically on your work anniversary. Joining dates are set by HR.</p>
          </section>
        )}
        {mine && (
          <footer className="app-credit" aria-label="About this app">
            <span>iSteer Connect · v{APP_VERSION}</span>
            <span>Built with <span className="heart" aria-label="love">❤️</span> by Murari</span>
          </footer>
        )}
      </div>
      {picMenu && (
        <Sheet title={u.fullName} onClose={() => setPicMenu(false)}>
          <div className="col" style={{ gap: 6 }}>
            <button className="btn btn-ghost sheet-item" onClick={() => { setPicMenu(false); openActive(); }}><CircleDashed size={20} />See story</button>
            <button className="btn btn-ghost sheet-item" onClick={() => { setPicMenu(false); setBigPic(true); }}><ImageIcon size={20} />View profile picture</button>
          </div>
        </Sheet>
      )}
      {bigPic && (
        <div className="pic-view" role="dialog" aria-label={`${u.fullName}'s profile picture`} onClick={() => setBigPic(false)}>
          <button className="icon-btn" aria-label="Close" style={{ position: 'absolute', top: 'calc(12px + var(--safe-t, 0px))', right: 12, color: '#fff' }}><X size={26} /></button>
          <img src={fileUrl(u.avatarUrl)} alt={u.fullName} draggable={false} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()} />
        </div>
      )}
      {viewer && <StoryViewer groups={viewer.groups} startGroup={viewer.start} onClose={() => setViewer(null)} onDeleted={() => { ach.reload(); p.reload(); }} />}
    </>
  );
}
