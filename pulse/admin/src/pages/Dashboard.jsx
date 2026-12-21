import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, FileText, MessageSquare, Palmtree, Percent, Users } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '@shared/api';
import { Avatar, ErrorBox, fmtDay, fmtTime, pct, useLoad } from '@shared/ui';
import { useAdmin } from '../state';
import { Filters, Kpi, RateBar, SeriesChart } from '../parts';

export default function Dashboard() {
  const a = useAdmin();
  const ov = useLoad(() => api(`/pulse/admin/overview?${a.query()}`), [a.from, a.to, a.group]);
  const d = ov.data;
  const hour = dayjs().hour();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      <div className="ph">
        <div><h1>{hello}</h1><p className="sub">{dayjs().format('dddd, D MMMM YYYY')} · how the team is moving</p></div>
        <Filters />
      </div>
      {ov.error && !d ? <ErrorBox error={ov.error} onRetry={ov.reload} /> : !d ? <Loading /> : (
        <>
          <div className="kpis">
            <Kpi icon={<CheckCircle2 size={15} />} label="Submitted today"
              value={d.todayBlock.workday ? `${d.todayBlock.submitted.length}/${d.todayBlock.expected}` : d.todayBlock.submitted.length}
              note={d.todayBlock.workday ? `${d.todayBlock.pending.length} still to submit` : d.todayBlock.note}
              bar={d.todayBlock.workday && d.todayBlock.expected ? (100 * d.todayBlock.submitted.length) / d.todayBlock.expected : undefined} />
            <Kpi icon={<Percent size={15} />} label={`Submission rate · ${a.rangeLabel.toLowerCase()}`} value={pct(d.rate)}
              delta={d.rate !== null && d.previousRate !== null ? d.rate - d.previousRate : null} />
            <Kpi icon={<FileText size={15} />} label="Updates in period" value={d.entries} note={`${d.participants} people taking part`} />
            <Kpi icon={<AlertTriangle size={15} />} label="Challenges raised" value={d.challengesCount} note="Blockers needing a look" />
            <Kpi icon={<MessageSquare size={15} />} label="Unread messages" value={d.unreadMessages} note={d.unreadMessages ? <Link to="/inbox">Open inbox →</Link> : 'All caught up'} />
          </div>

          <div className="grid2">
            <div className="stack">
              <div className="card">
                <div className="card-h"><h3>Daily submission rate</h3><span className="tiny muted">Weekends &amp; holidays are skipped</span></div>
                <div className="card-b"><SeriesChart series={d.series} /></div>
              </div>
              <div className="card">
                <div className="card-h"><h3>Recent challenges</h3><Link to="/insights" className="small bold">See all</Link></div>
                <div className="card-b">
                  {d.recentChallenges.length === 0 ? <p className="muted small">No blockers reported in this period.</p> : d.recentChallenges.map((c, i) => (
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

            <div className="stack">
              <div className="card">
                <div className="card-h"><h3>Today</h3>{d.todayBlock.note && <span className="chip">{d.todayBlock.note}</span>}</div>
                <div className="card-b">
                  {d.todayBlock.pending.length > 0 && <>
                    <p className="label" style={{ marginBottom: 4 }}><Clock size={14} />Waiting for ({d.todayBlock.pending.length})</p>
                    <div className="plist" style={{ marginBottom: 12 }}>
                      {d.todayBlock.pending.map((p) => (
                        <Link key={p.id} to={`/people/${p.id}`} className="pitem"><Avatar person={p} size={30} /><span className="nm grow small bold">{p.name}</span><span className="chip" style={{ height: 22 }}>Pending</span></Link>
                      ))}
                    </div>
                  </>}
                  <p className="label" style={{ marginBottom: 4 }}><CheckCircle2 size={14} />Submitted ({d.todayBlock.submitted.length})</p>
                  {d.todayBlock.submitted.length === 0 ? <p className="muted small">No updates yet today.</p> : (
                    <div className="plist">
                      {d.todayBlock.submitted.map((s) => (
                        <Link key={s.person.id} to={`/people/${s.person.id}?d=${d.today}`} className="pitem" style={{ alignItems: 'flex-start' }}>
                          <Avatar person={s.person} size={30} />
                          <span className="grow" style={{ minWidth: 0 }}>
                            <span className="row between"><span className="nm small bold">{s.person.name}</span><span className="tiny muted">{fmtTime(s.at)}</span></span>
                            <span className="tiny muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.preview}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {d.todayBlock.onLeave.length > 0 && <>
                    <p className="label" style={{ margin: '12px 0 4px' }}><Palmtree size={14} />On leave ({d.todayBlock.onLeave.length})</p>
                    <div className="row wrap" style={{ gap: 6 }}>{d.todayBlock.onLeave.map((p) => <Link key={p.id} to={`/people/${p.id}`} className="chip">{p.name}</Link>)}</div>
                  </>}
                </div>
              </div>
              <div className="card">
                <div className="card-h"><h3>Needs attention</h3><span className="tiny muted">2+ missed days</span></div>
                <div className="card-b">
                  {d.needsAttention.length === 0 ? <p className="muted small"><Users size={14} style={{ verticalAlign: -2 }} /> Everyone is on track.</p> : (
                    <div className="plist">
                      {d.needsAttention.map((r) => (
                        <Link key={r.person.id} to={`/people/${r.person.id}`} className="pitem">
                          <Avatar person={r.person} size={30} />
                          <span className="grow" style={{ minWidth: 0 }}><span className="nm small bold" style={{ display: 'block' }}>{r.person.name}</span>
                            <span className="tiny muted">{r.range.missed} missed · {r.range.submitted}/{r.range.expected} days</span></span>
                          <span style={{ width: 120 }}><RateBar rate={r.range.rate} /></span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="kpis">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton" style={{ height: 104 }} />)}</div>
      <div className="grid2"><div className="skeleton" style={{ height: 320 }} /><div className="skeleton" style={{ height: 320 }} /></div>
    </div>
  );
}
