import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Megaphone, Cake, PartyPopper, CalendarDays, Users } from 'lucide-react';
import TopBar from '../components/TopBar';
import StoryStrip from '../components/StoryStrip';
import StoryViewer from '../components/StoryViewer';
import PostCard from '../components/PostCard';
import Avatar from '../components/Avatar';
import MediaGrid from '../components/MediaGrid';
import { CommunityIcon, Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { ago, eventDate } from '../lib/time';
import { plural } from '../lib/plural';

export function useStories() {
  const st = useAsync(() => api('/stories'), []);
  const markSeen = useCallback((id) => st.setData((d) => d && ({
    ...d, groups: d.groups.map((g) => {
      const stories = g.stories.map((s) => (s.id === id ? { ...s, seen: true } : s));
      return { ...g, stories, allSeen: stories.every((s) => s.seen) };
    })
  })), [st.setData]);
  return { ...st, markSeen };
}

export default function Home() {
  const nav = useNavigate();
  const stories = useStories();
  const [viewer, setViewer] = useState(null);
  const feed = useAsync(() => api('/feed'), []);
  const side = useAsync(() => api('/home/highlights'), []);

  useEffect(() => {
    const h = (e) => { if (e.detail?.type === 'post') feed.reload(); };
    window.addEventListener('isteer:event', h);
    return () => window.removeEventListener('isteer:event', h);
  }, [feed.reload]);

  const groups = stories.data?.groups || [];
  const hl = side.data;
  const global = hl?.latestAnnouncement;
  const updatePost = (p) => feed.setData((d) => d.map((x) => (x.id === p.id ? p : x)));

  return (
    <>
      <TopBar brand />
      <div className="page wide" style={{ paddingTop: 12 }}>
        <div className="with-rail">
          <div className="content">
            <section className="card" style={{ padding: '12px 0 10px', marginInline: -4 }} aria-label="Stories">
              {stories.loading && !stories.data ? <div style={{ height: 92 }} /> : <StoryStrip groups={groups} onOpen={(i) => setViewer(i)} />}
            </section>

            {global && (
              <Link to="/c/global" className="card" style={{ background: 'linear-gradient(135deg, #0A5680, #077BB1 60%, #118AC3)', color: '#fff', border: 'none', overflow: 'hidden', display: 'block' }}>
                <div className="row" style={{ padding: '14px 16px 10px' }}>
                  <span className="center" style={{ width: 38, height: 38, borderRadius: 11, background: 'rgba(255,255,255,.16)' }}><Megaphone size={20} /></span>
                  <span className="col grow" style={{ gap: 0 }}><b className="small">iSteer Global</b><span className="xs" style={{ color: '#D7ECF7' }}>{ago(global.publishedAt || global.createdAt)}</span></span>
                </div>
                {global.title && <h2 style={{ padding: '0 16px 4px', fontSize: 22, lineHeight: 1.2 }}>{global.title}</h2>}
                {global.body && <p style={{ padding: '0 16px 14px', color: '#E6F2F9', whiteSpace: 'pre-wrap', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{global.body}</p>}
                {global.media?.length > 0 && <div onClick={(e) => e.preventDefault()}><MediaGrid media={global.media.slice(0, 1)} /></div>}
              </Link>
            )}

            {hl?.myCommunities?.length > 0 && (
              <section className="section" aria-label="Your communities">
                <div className="section-head"><h2>Your communities</h2><Link to="/communities" className="small bold">See all</Link></div>
                <div className="hscroll" style={{ gap: 10, margin: '0 -16px', padding: '0 16px' }}>
                  {hl.myCommunities.map((c) => (
                    <Link key={c.id} to={`/c/${c.slug}`} className="card" style={{ width: 132, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--ink)' }}>
                      <CommunityIcon c={c} size={38} />
                      <span className="small bold ellipsis">{c.name}</span>
                      <span className="xs muted">{plural(c.memberCount, 'member')}{c.newPosts ? ` · ${c.newPosts} new` : ''}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="section" aria-label="Latest posts">
              <h2 className="desktop-only">Latest from your communities</h2>
              {feed.loading && !feed.data && <Loading />}
              {feed.data?.length === 0 && (
                <div className="card"><Empty icon={Users} title="Nothing here yet" text="Join a few communities to see their posts here." action={<button className="btn btn-primary btn-sm" onClick={() => nav('/communities')}>Browse communities</button>} /></div>
              )}
              {feed.data?.filter((p) => p.id !== global?.id).map((p) => <PostCard key={p.id} post={p} showCommunity onChange={updatePost} onDelete={() => feed.setData((d) => d.filter((x) => x.id !== p.id))} />)}
            </section>
          </div>

          <aside className="rail desktop-only">
            {hl?.celebrations?.length > 0 && (
              <div className="card card-pad col">
                <h2>Celebrating today</h2>
                {hl.celebrations.map((c) => (
                  <Link key={c.user.id + c.kind} to={`/u/${c.user.username}`} className="row" style={{ color: 'var(--ink)' }}>
                    <Avatar user={c.user} size={40} />
                    <span className="col grow" style={{ gap: 0 }}><span className="small bold">{c.user.fullName}</span>
                      <span className="xs muted row" style={{ gap: 4 }}>{c.kind === 'BIRTHDAY' ? <><Cake size={13} />Birthday</> : <><PartyPopper size={13} />{c.years} years at iSteer</>}</span></span>
                  </Link>
                ))}
              </div>
            )}
            <div className="card card-pad col">
              <h2>Upcoming events</h2>
              {!hl?.events?.length && <p className="small muted">No events planned yet.</p>}
              {hl?.events?.map((e) => (
                <Link key={e.id} to={`/c/${e.communitySlug}`} className="row" style={{ color: 'var(--ink)', alignItems: 'flex-start' }}>
                  <span className="col center" style={{ width: 46, height: 50, borderRadius: 10, background: 'var(--brand-50)', gap: 0, flexShrink: 0 }}>
                    <span className="xs bold" style={{ color: 'var(--brand)' }}>{new Date(e.event.at).toLocaleString('en', { month: 'short' }).toUpperCase()}</span>
                    <b style={{ fontSize: 18 }}>{new Date(e.event.at).getDate()}</b>
                  </span>
                  <span className="col grow" style={{ gap: 1 }}><span className="small bold">{e.title || e.body?.slice(0, 40)}</span><span className="xs muted">{eventDate(e.event.at)} · {e.event.going} going</span><span className="xs muted">{e.communityName}</span></span>
                </Link>
              ))}
            </div>
            {hl?.suggested?.length > 0 && (
              <div className="card card-pad col">
                <h2>Communities to join</h2>
                {hl.suggested.map((c) => (
                  <Link key={c.id} to={`/c/${c.slug}`} className="row" style={{ color: 'var(--ink)' }}>
                    <CommunityIcon c={c} size={36} /><span className="col grow" style={{ gap: 0 }}><span className="small bold">{c.name}</span><span className="xs muted">{plural(c.memberCount, 'member')}</span></span>
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
      {viewer !== null && groups[viewer] && <StoryViewer groups={groups} startGroup={viewer} onClose={() => { setViewer(null); }} onSeen={stories.markSeen} onDeleted={() => stories.reload()} />}
    </>
  );
}
