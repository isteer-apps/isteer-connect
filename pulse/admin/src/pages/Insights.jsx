import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download, FileText, Palmtree, Percent, Sun, Users } from 'lucide-react';
import { api, download } from '@shared/api';
import { Avatar, ErrorBox, fmtDay, pct, useLoad, useToast } from '@shared/ui';
import { useAdmin } from '../state';
import { Filters, Kpi, PeopleChart, RateBar, SeriesChart } from '../parts';

export default function Insights() {
  const a = useAdmin();
  const toast = useToast();
  const [tab, setTab] = useState('people');
  const ins = useLoad(() => api(`/pulse/admin/insights?${a.query()}`), [a.from, a.to, a.group]);
  const d = ins.data;
  const group = a.groups.find((g) => g.id === a.group);

  return (
    <div>
      <div className="ph">
        <div><h1>Insights</h1><p className="sub">{group ? group.name : 'Everyone'} · {a.rangeLabel.toLowerCase()}</p></div>
        <Filters>
          <button className="btn sm" onClick={() => download(`/pulse/admin/export?${a.query()}`, 'pulse.csv').then(() => toast('CSV downloaded')).catch((e) => toast(e.message, 'error'))}><Download size={15} />Export CSV</button>
        </Filters>
      </div>
      {ins.error && !d ? <ErrorBox error={ins.error} onRetry={ins.reload} /> : !d ? <div className="skeleton" style={{ height: 480 }} /> : (
        <>
          <div className="kpis">
            <Kpi icon={<Percent size={15} />} label="Submission rate" value={pct(d.rate)} bar={d.rate ?? undefined} />
            <Kpi icon={<FileText size={15} />} label="Updates" value={d.entries} note={`from ${d.participants} people`} />
            <Kpi icon={<AlertTriangle size={15} />} label="Challenges raised" value={d.challenges.length} />
            <Kpi icon={<Sun size={15} />} label="Weekend / holiday updates" value={d.extraDays} />
            <Kpi icon={<Palmtree size={15} />} label="Leave days" value={d.leaveDays} />
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-h"><h3>Daily submission rate</h3><span className="tiny muted">share of expected people who submitted</span></div>
            <div className="card-b"><SeriesChart series={d.series} height={260} /></div>
          </div>

          <div className="grid2">
            <div className="card">
              <div className="card-h">
                <div className="seg">
                  <button className={tab === 'people' ? 'on' : ''} onClick={() => setTab('people')}>By person</button>
                  {!group && d.groups.length > 0 && <button className={tab === 'groups' ? 'on' : ''} onClick={() => setTab('groups')}>By group</button>}
                  <button className={tab === 'table' ? 'on' : ''} onClick={() => setTab('table')}>Table</button>
                </div>
              </div>
              <div className="card-b">
                {tab === 'people' && <PeopleChart rows={d.people} />}
                {tab === 'groups' && (
                  <div className="plist">
                    {d.groups.map((g) => (
                      <button key={g.group.id} className="pitem" style={{ border: 0, borderBottom: '1px solid var(--line-2)', background: 'none', textAlign: 'left', width: '100%' }} onClick={() => a.setGroup(g.group.id)}>
                        <span className="badge-dot" style={{ background: g.group.color, width: 12, height: 12 }} />
                        <span className="grow"><span className="bold nm" style={{ display: 'block' }}>{g.group.name}</span><span className="tiny muted">{g.members} people · {g.entries} updates</span></span>
                        <span style={{ width: 170 }}><RateBar rate={g.rate} /></span>
                      </button>
                    ))}
                  </div>
                )}
                {tab === 'table' && (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Person</th><th>Rate</th><th>Submitted</th><th>Missed</th><th>Weekend</th><th>Leave</th></tr></thead>
                      <tbody>{d.people.map((r) => (
                        <tr key={r.person.id}>
                          <td><Link to={`/people/${r.person.id}`} className="person-cell" style={{ color: 'inherit', minWidth: 160 }}><Avatar person={r.person} size={26} /><span className="nm small">{r.person.name}</span></Link></td>
                          <td><RateBar rate={r.range.rate} /></td>
                          <td>{r.range.submitted}/{r.range.expected}</td>
                          <td style={{ color: r.range.missed ? 'var(--danger)' : undefined }}>{r.range.missed}</td>
                          <td>{r.range.extra}</td><td>{r.range.leave}</td>
                        </tr>))}</tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="stack">
              <div className="card">
                <div className="card-h"><h3>What the team worked on</h3><span className="tiny muted">most mentioned words</span></div>
                <div className="card-b">
                  {d.keywords.length === 0 ? <p className="muted small">Not enough updates yet.</p> : (
                    <div className="kw">{d.keywords.map((k, i) => (
                      <span key={k.word} style={{ fontSize: 12 + Math.round(6 * (1 - i / d.keywords.length)), opacity: 1 - i / (d.keywords.length * 1.8) }}>{k.word} <small style={{ opacity: .7 }}>{k.count}</small></span>
                    ))}</div>
                  )}
                </div>
              </div>
              <div className="card">
                <div className="card-h"><h3>Challenges &amp; support needed</h3><span className="chip">{d.challenges.length}</span></div>
                <div className="card-b" style={{ maxHeight: 520, overflow: 'auto' }}>
                  {d.challenges.length === 0 ? <p className="muted small"><Users size={14} style={{ verticalAlign: -2 }} /> No blockers reported. </p> : d.challenges.map((c, i) => (
                    <div key={i} className="chal">
                      <Link to={`/people/${c.person.id}?d=${c.date}`} className="row" style={{ gap: 8, color: 'inherit' }}>
                        <Avatar person={c.person} size={24} /><b className="small">{c.person.name}</b><span className="tiny muted">· {fmtDay(c.date)}</span>
                      </Link>
                      <div className="t">{c.text}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
