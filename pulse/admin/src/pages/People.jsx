import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, MessageSquare, Search, Users } from 'lucide-react';
import { api, download } from '@shared/api';
import { WeekStrip } from '@shared/Calendar';
import { Avatar, ErrorBox, ago, useLoad, useToast } from '@shared/ui';
import { useAdmin } from '../state';
import { Filters, GroupChips, RateBar } from '../parts';

const SORTS = {
  name: (r) => r.person.name.toLowerCase(),
  rate: (r) => r.range.rate ?? -1,
  missed: (r) => r.range.missed,
  streak: (r) => r.range.streak,
  last: (r) => r.lastSubmittedAt || ''
};

export default function People() {
  const a = useAdmin();
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [sort, setSort] = useState({ key: 'name', dir: 1 });
  const list = useLoad(() => api(`/pulse/admin/people?${a.query(showAll ? '&all=true' : '')}`), [a.from, a.to, a.group, showAll]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const f = (list.data || []).filter((r) => !t || r.person.name.toLowerCase().includes(t) || r.person.email.toLowerCase().includes(t));
    const get = SORTS[sort.key];
    return [...f].sort((x, y) => (get(x) < get(y) ? -1 : get(x) > get(y) ? 1 : 0) * sort.dir);
  }, [list.data, q, sort]);

  const th = (key, label) => (
    <th className="sort" onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === 'name' ? 1 : -1 }))}>
      {label} {sort.key === key && (sort.dir > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
    </th>
  );

  return (
    <div>
      <div className="ph">
        <div><h1>People</h1><p className="sub">{list.data ? `${list.data.length} ${showAll ? 'people (including stopped)' : 'taking part'}` : ' '}</p></div>
        <Filters>
          <div className="search"><Search size={16} /><input className="input" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 210 }} /></div>
          <button className="fbtn" onClick={() => setShowAll((s) => !s)}>{showAll ? 'Hide stopped' : 'Show stopped'}</button>
          <button className="fbtn" onClick={() => download(`/pulse/admin/export?${a.query()}`, 'pulse.csv').catch((e) => toast(e.message, 'error'))}><Download size={15} />CSV</button>
        </Filters>
      </div>
      {list.error && !list.data ? <ErrorBox error={list.error} onRetry={list.reload} /> : !list.data ? <div className="skeleton" style={{ height: 420 }} /> : rows.length === 0 ? (
        <div className="card empty"><Users size={30} /><p className="bold" style={{ color: 'var(--ink)' }}>{q ? 'No one matches your search' : 'No one yet'}</p>
          <p className="small">{q ? 'Try another name.' : 'People appear here after they sign in to the Pulse app for the first time.'}</p></div>
      ) : (
        <div className="card table-wrap">
          <table className="table responsive">
            <thead><tr>{th('name', 'Person')}<th>Groups</th><th>This week</th>{th('rate', 'Rate')}{th('missed', 'Missed')}{th('streak', 'Streak')}{th('last', 'Last update')}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.person.id} className="click" onClick={() => nav(`/people/${r.person.id}`)} style={{ opacity: r.active ? 1 : .55 }}>
                  <td><div className="person-cell"><Avatar person={r.person} size={34} /><div style={{ minWidth: 0 }}>
                    <div className="nm row" style={{ gap: 6 }}>{r.person.name}{r.unreadMessages > 0 && <span className="chip info" style={{ height: 20, fontSize: 11 }}><MessageSquare size={11} />{r.unreadMessages}</span>}{!r.active && <span className="chip" style={{ height: 20, fontSize: 11 }}>Stopped</span>}</div>
                    <div className="tiny muted ellipsis">{r.person.email}</div></div></div></td>
                  <td><GroupChips groups={r.groups} /></td>
                  <td><WeekStrip days={r.week} /></td>
                  <td><RateBar rate={r.range.rate} /><div className="tiny muted">{r.range.submitted}/{r.range.expected} days</div></td>
                  <td style={{ color: r.range.missed ? 'var(--danger)' : 'var(--ink-3)', fontWeight: 650 }}>{r.range.missed || '–'}</td>
                  <td>{r.range.streak ? `🔥 ${r.range.streak}` : '–'}</td>
                  <td className="small muted">{r.lastSubmittedAt ? ago(r.lastSubmittedAt) : 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mcards">
            {rows.map((r) => (
              <Link key={r.person.id} to={`/people/${r.person.id}`} className="mcard">
                <div className="row"><Avatar person={r.person} size={36} /><div className="grow" style={{ minWidth: 0 }}><div className="bold ellipsis">{r.person.name}</div><div className="tiny muted">{r.range.submitted}/{r.range.expected} days · {r.range.missed} missed</div></div><WeekStrip days={r.week} /></div>
                <RateBar rate={r.range.rate} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
