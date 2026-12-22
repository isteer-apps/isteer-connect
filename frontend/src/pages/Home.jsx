import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import TopBar from '../components/TopBar';
import StoryStrip from '../components/StoryStrip';
import StoryViewer from '../components/StoryViewer';
import PostCard from '../components/PostCard';
import { Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';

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

  useEffect(() => {
    const h = (e) => { if (e.detail?.type === 'post') feed.reload(); };
    window.addEventListener('isteer:event', h);
    return () => window.removeEventListener('isteer:event', h);
  }, [feed.reload]);

  const groups = stories.data?.groups || [];
  const updatePost = (p) => feed.setData((d) => d.map((x) => (x.id === p.id ? p : x)));

  // Home is just stories + posts, like Instagram. Events, communities and celebrations live in their own tabs.
  return (
    <>
      <TopBar brand />
      <div className="page feed-page" style={{ paddingTop: 12 }}>
        <section className="card" style={{ padding: '12px 0 10px' }} aria-label="Stories">
          {stories.loading && !stories.data ? <div style={{ height: 92 }} /> : <StoryStrip groups={groups} onOpen={(i) => setViewer(i)} />}
        </section>
        <section className="col" style={{ gap: 16 }} aria-label="Posts">
          {feed.loading && !feed.data && <Loading />}
          {feed.data?.length === 0 && (
            <div className="card"><Empty icon={Users} title="Nothing here yet" text="Join a few communities to see their posts here." action={<button className="btn btn-primary btn-sm" onClick={() => nav('/communities')}>Browse communities</button>} /></div>
          )}
          {feed.data?.map((p) => <PostCard key={p.id} post={p} showCommunity onChange={updatePost} onDelete={() => feed.setData((d) => d.filter((x) => x.id !== p.id))} />)}
        </section>
      </div>
      {viewer !== null && groups[viewer] && <StoryViewer groups={groups} startGroup={viewer} onClose={() => setViewer(null)} onSeen={stories.markSeen} onDeleted={() => stories.reload()} />}
    </>
  );
}
