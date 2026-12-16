import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus, Trophy, ChevronRight, CircleDashed } from 'lucide-react';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import StoryViewer from '../components/StoryViewer';
import { CommunityIcon, Empty, Loading } from '../components/Bits';
import { fileUrl } from '../api/client';
import { useStories } from './Home';
import { useAuth } from '../state/auth';
import { ago } from '../lib/time';
import { plural } from '../lib/plural';

function Tile({ group, onOpen, tall = false, me }) {
  const s = group.stories[group.stories.length - 1];
  const mine = group.kind === 'USER' && group.user.id === me;
  const isC = group.kind === 'COMMUNITY';
  return (
    <button className={`story-tile ${group.allSeen && !mine ? 'seen' : ''}`} onClick={onOpen} style={{ height: tall ? 200 : 168, background: s.mediaType === 'TEXT' ? s.bgColor : '#12354A' }}
      aria-label={`${isC ? group.community.name : group.user.fullName} story`}>
      {s.mediaType === 'IMAGE' && <img className="bg" src={fileUrl(s.mediaUrl)} alt="" loading="lazy" />}
      {s.mediaType === 'VIDEO' && <video className="bg" src={fileUrl(s.mediaUrl) + '#t=0.5'} muted playsInline preload="metadata" />}
      {isC ? <CommunityIcon c={group.community} size={34} radius={17} /> : <span style={{ borderRadius: '50%', border: '2px solid #fff', display: 'inline-flex', alignSelf: 'flex-start' }}><Avatar user={group.user} size={32} stone={false} /></span>}
      {s.mediaType === 'TEXT' && <span className="tile-text" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{s.text}</span>}
      <span className="col" style={{ gap: 1 }}><span className="xs bold ellipsis">{isC ? group.community.name : mine ? 'You' : group.user.fullName}</span><span className="xs" style={{ opacity: .9 }}>{mine ? 'Your story' : group.allSeen ? 'Seen' : ago(s.createdAt)}</span></span>
    </button>
  );
}

export default function Stories() {
  const nav = useNavigate();
  const { user } = useAuth();
  const st = useStories();
  const [filter, setFilter] = useState('ALL');
  const [viewer, setViewer] = useState(null);
  const groups = st.data?.groups || [];
  const view = useMemo(() => groups.map((g, i) => ({ g, i })), [groups]);
  const communities = view.filter(({ g }) => g.kind === 'COMMUNITY');
  const people = view.filter(({ g }) => g.kind === 'USER');

  return (
    <>
      <TopBar title="Stories" right={<button className="btn btn-primary btn-sm" onClick={() => nav('/stories/new')} style={{ marginRight: 4 }}><Plus size={16} />Add story</button>} />
      <div className="page wide">
        <div className="row desktop-only" style={{ justifyContent: 'space-between' }}><h1>Stories</h1><button className="btn btn-primary" onClick={() => nav('/stories/new')}><Plus size={18} />Add story</button></div>
        <div className="hscroll" role="tablist" style={{ gap: 8 }}>
          {[['ALL', 'All'], ['PEOPLE', 'People'], ['COMMUNITIES', 'Communities']].map(([id, l]) => (
            <button key={id} role="tab" aria-selected={filter === id} className={`chip ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>{l}</button>
          ))}
          <Link to={`/u/${user.username}#achievements`} className="chip"><Trophy size={14} />Achievements</Link>
        </div>
        {st.loading && !st.data && <Loading />}
        {st.data && groups.length === 0 && <div className="card"><Empty icon={CircleDashed} title="No stories right now" text="Stories last 24 hours. Share a moment from your day." action={<button className="btn btn-primary btn-sm" onClick={() => nav('/stories/new')}>Add story</button>} /></div>}
        {filter !== 'PEOPLE' && communities.length > 0 && (
          <section className="section"><div className="section-head"><h2>From communities</h2><span className="xs muted">Open to everyone</span></div>
            <div className="hscroll" style={{ gap: 10, margin: '0 -16px', padding: '0 16px' }}>
              {communities.map(({ g, i }) => <div key={g.key} style={{ width: 124 }}><Tile group={g} tall me={user.id} onOpen={() => setViewer(i)} /></div>)}
            </div></section>
        )}
        {filter !== 'COMMUNITIES' && people.length > 0 && (
          <section className="section"><h2>From people</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))', gap: 10 }}>
              {people.map(({ g, i }) => <Tile key={g.key} group={g} me={user.id} onOpen={() => setViewer(i)} />)}
            </div></section>
        )}
        <Link to={`/u/${user.username}#achievements`} className="card row" style={{ padding: 14, color: 'var(--ink)', gap: 12 }}>
          <span className="center" style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--orange-50)', color: 'var(--orange-600)' }}><Trophy size={20} /></span>
          <span className="col grow" style={{ gap: 2 }}><b className="small">Stories become Achievements</b><span className="xs muted">After 24 hours they stay on each profile.</span></span>
          <ChevronRight size={18} className="muted" />
        </Link>
      </div>
      {viewer !== null && <StoryViewer groups={groups} startGroup={viewer} onClose={() => setViewer(null)} onSeen={st.markSeen} onDeleted={() => st.reload()} />}
    </>
  );
}
