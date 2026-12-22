import { useEffect, useState } from 'react';
import { useDebounce } from '../lib/useDebounce';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import { CommunityIcon, Empty } from '../components/Bits';
import { api } from '../api/client';

export default function People() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [res, setRes] = useState({ users: [], communities: [] });
  const dq = useDebounce(q.trim(), 300);
  const [allCommunities, setAllCommunities] = useState(null);
  // Community list changes rarely: load it once and filter on the phone.
  useEffect(() => { api('/communities').then(setAllCommunities).catch(() => setAllCommunities([])); }, []);
  useEffect(() => {
    setParams(dq ? { q: dq } : {}, { replace: true });
    const ctrl = new AbortController(); // a newer search cancels the older one
    api(`/users?q=${encodeURIComponent(dq)}&limit=40`, { signal: ctrl.signal })
      .then((users) => setRes((r) => ({ ...r, users })))
      .catch(() => {});
    return () => ctrl.abort();
  }, [dq]);
  useEffect(() => {
    const k = dq.toLowerCase();
    setRes((r) => ({ ...r, communities: k && allCommunities ? allCommunities.filter((c) => c.type !== 'GLOBAL' && c.name.toLowerCase().includes(k)) : [] }));
  }, [dq, allCommunities]);
  return (
    <>
      <TopBar title="People" back />
      <div className="page">
        <h1 className="desktop-only">People</h1>
        <div className="input-wrap"><Search size={19} /><label htmlFor="pq" className="sr-only">Search</label><input id="pq" className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, team or designation" /></div>
        {res.communities.length > 0 && (
          <section className="section"><h2>Communities</h2>
            {res.communities.map((c) => <Link key={c.id} to={`/c/${c.slug}`} className="card row" style={{ padding: 12, color: 'var(--ink)' }}><CommunityIcon c={c} size={40} /><span className="col grow" style={{ gap: 0 }}><b className="small">{c.name}</b><span className="xs muted">{c.memberCount === 1 ? '1 member' : `${c.memberCount} members`}</span></span></Link>)}
          </section>
        )}
        <section className="section"><h2>{q ? 'People' : 'Everyone at iSteer'}</h2>
          {res.users.length === 0 && <div className="card"><Empty icon={Users} text="No one matches that search." /></div>}
          <div className="card" style={{ overflow: 'hidden' }}>
            {res.users.map((u, i) => (
              <Link key={u.id} to={`/u/${u.username}`} className="row" style={{ padding: 12, color: 'var(--ink)', borderTop: i ? '1px solid var(--line-2)' : 'none' }}>
                <Avatar user={u} size={46} ring={u.hasActiveStory} />
                <span className="col grow" style={{ gap: 0 }}><b className="small">{u.fullName}</b><span className="xs muted">{[u.designation, u.team].filter(Boolean).join(' · ') || '@' + u.username}</span></span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
