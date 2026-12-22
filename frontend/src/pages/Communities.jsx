import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Users, Clock } from 'lucide-react';
import TopBar from '../components/TopBar';
import { CommunityIcon, Empty, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../state/toast';
import { plural } from '../lib/plural';

export default function Communities() {
  useEffect(() => { window.dispatchEvent(new Event('communities:changed')); }, []);
  const nav = useNavigate();
  const toast = useToast();
  const list = useAsync(() => api('/communities'), []);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('mine');

  const shown = useMemo(() => {
    const all = (list.data || []).filter((c) => c.type !== 'GLOBAL');
    const f = all.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
    return tab === 'mine' ? f.filter((c) => c.myStatus === 'APPROVED') : f;
  }, [list.data, q, tab]);
  const mineCreatedPending = (list.data || []).filter((c) => c.status === 'PENDING');

  const join = async (c) => {
    try { const r = await api(`/communities/${c.id}/join`, { method: 'POST' }); list.setData((d) => d.map((x) => (x.id === c.id ? r : x))); toast('Request sent. You can enter once it\'s approved.'); }
    catch (e) { toast(e.message); }
  };

  return (
    <>
      <TopBar title="Communities" right={<button className="icon-btn" aria-label="Create community" onClick={() => nav('/communities/new')}><Plus size={24} /></button>} />
      <div className="page">
        <div className="row desktop-only" style={{ justifyContent: 'space-between' }}>
          <h1>Communities</h1><button className="btn btn-primary" onClick={() => nav('/communities/new')}><Plus size={18} />Create community</button>
        </div>
        <div className="input-wrap"><Search size={19} /><label htmlFor="cq" className="sr-only">Search communities</label><input id="cq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search communities" /></div>
        <div className="row" role="tablist" style={{ gap: 8 }}>
          <button role="tab" className={`chip ${tab === 'mine' ? 'active' : ''}`} aria-selected={tab === 'mine'} onClick={() => setTab('mine')}>Joined</button>
          <button role="tab" className={`chip ${tab === 'all' ? 'active' : ''}`} aria-selected={tab === 'all'} onClick={() => setTab('all')}>Discover</button>
        </div>
        {mineCreatedPending.length > 0 && (
          <div className="banner"><Clock size={20} style={{ color: 'var(--brand)', flexShrink: 0 }} />
            <div className="grow"><b className="small">Waiting for approval</b><p>{mineCreatedPending.map((c) => c.name).join(', ')} will go live once an admin approves.</p></div></div>
        )}
        {list.loading && !list.data && <Loading />}
        {list.data && shown.length === 0 && <div className="card"><Empty icon={Users} title={tab === 'mine' ? 'You haven\'t joined any yet' : 'No communities found'} text="Try Discover, or start one for your team." /></div>}
        <div className="col" style={{ gap: 10 }}>
          {shown.map((c) => (
            <div key={c.id} className="card row" style={{ padding: 12, gap: 12 }}>
              <Link to={`/c/${c.slug}`} className="row grow" style={{ color: 'var(--ink)', gap: 12, minWidth: 0 }}>
                <CommunityIcon c={c} size={48} />
                <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                  <span className="bold ellipsis">{c.name}</span>
                  <span className="xs muted ellipsis">{plural(c.memberCount, 'member')}{c.description ? ` · ${c.description}` : ''}</span>
                </span>
              </Link>
              {c.myStatus === 'APPROVED' ? (c.newPosts ? <span className="count">{c.newPosts}</span> : null)
                : c.myStatus === 'PENDING' ? <span className="badge badge-orange">Requested</span>
                : <button className="btn btn-soft btn-sm" onClick={() => join(c)}>Join</button>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
