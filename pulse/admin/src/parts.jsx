import { Check, ChevronDown, Layers, CalendarRange } from 'lucide-react';
import dayjs from 'dayjs';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Dropdown, pct } from '@shared/ui';
import { RANGES, useAdmin } from './state';

export const rateColor = (r) => (r === null || r === undefined ? 'var(--ink-4)' : r >= 90 ? 'var(--d-sub)' : r >= 70 ? '#D99A21' : 'var(--d-miss)');
const RAW = { green: '#16A34A', amber: '#D99A21', red: '#DC2626', brand: '#077BB1', grey: '#CBD5DF' };
const rawRate = (r) => (r === null || r === undefined ? RAW.grey : r >= 90 ? RAW.green : r >= 70 ? RAW.amber : RAW.red);

/** Group + date-range dropdowns. Choices are remembered while moving between pages. */
export function Filters({ showRange = true, showGroup = true, children }) {
  const a = useAdmin();
  const g = a.groups.find((x) => x.id === a.group);
  return (
    <div className="filters">
      {showGroup && (
        <Dropdown align="left" trigger={({ toggle }) => (
          <button className="fbtn" onClick={toggle}>
            {g ? <span className="badge-dot" style={{ background: g.color }} /> : <Layers size={15} />}
            <span className="k">Group</span>{g ? g.name : 'Everyone'}<ChevronDown size={15} />
          </button>
        )}>
          <button className={!a.group ? 'active' : ''} onClick={() => a.setGroup(null)}><Layers size={15} />Everyone{!a.group && <Check size={15} style={{ marginLeft: 'auto' }} />}</button>
          {a.groups.length > 0 && <div className="sep" />}
          {a.groups.map((x) => (
            <button key={x.id} className={a.group === x.id ? 'active' : ''} onClick={() => a.setGroup(x.id)}>
              <span className="badge-dot" style={{ background: x.color }} />{x.name}
              <span className="tiny muted" style={{ marginLeft: 'auto' }}>{x.members.length}</span>
            </button>
          ))}
        </Dropdown>
      )}
      {showRange && (
        <Dropdown align="left" trigger={({ toggle }) => (
          <button className="fbtn" onClick={toggle}><CalendarRange size={15} />{a.rangeLabel}
            <span className="k" style={{ fontSize: 12.5 }}>{dayjs(a.from).format('D MMM')} – {dayjs(a.to).format('D MMM')}</span><ChevronDown size={15} /></button>
        )}>
          {RANGES.map((r) => (
            <button key={r.key} className={a.range === r.key ? 'active' : ''} onClick={() => a.setRange(r.key)}>
              {r.label}{a.range === r.key && <Check size={15} style={{ marginLeft: 'auto' }} />}
            </button>
          ))}
        </Dropdown>
      )}
      {children}
    </div>
  );
}

export function RateBar({ rate }) {
  return (
    <div className="ratebar">
      <span className="track"><i style={{ width: `${rate ?? 0}%`, background: rateColor(rate) }} /></span>
      <b style={{ color: rateColor(rate) }}>{pct(rate)}</b>
    </div>
  );
}

export function Kpi({ label, value, icon, delta, bar, note }) {
  return (
    <div className="kpi">
      <span className="l">{icon}{label}</span>
      <span className="v">{value}</span>
      {delta !== undefined && delta !== null && (
        <span className={'d ' + (delta > 0.05 ? 'up' : delta < -0.05 ? 'down' : 'flat')}>
          {delta > 0.05 ? '▲' : delta < -0.05 ? '▼' : '•'} {Math.abs(delta).toFixed(1)} pts vs previous period
        </span>
      )}
      {note && <span className="d flat">{note}</span>}
      {bar !== undefined && <span className="bar"><i style={{ width: `${Math.min(100, bar)}%`, background: rateColor(bar) }} /></span>}
    </div>
  );
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tip">
      <b>{dayjs(p.date).format('ddd, D MMM')}</b><br />
      {p.expected ? <>{p.submitted} of {p.expected} submitted · {pct(p.rate)}</> : <span className="muted">No one expected (weekend/holiday)</span>}
    </div>
  );
}

/** Team submission rate per working day (weekends and holidays are left out, not shown as zero). */
export function SeriesChart({ series, height = 240 }) {
  const data = series.filter((p) => p.expected > 0).map((p) => ({ ...p, label: dayjs(p.date).format('D MMM') }));
  if (!data.length) return <p className="muted small" style={{ padding: '30px 0', textAlign: 'center' }}>No working days in this period yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#EEF2F6" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11.5, fill: '#6B7884' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11.5, fill: '#6B7884' }} tickLine={false} axisLine={false} unit="%" />
        <Tooltip cursor={{ fill: '#F2F6F9' }} content={<Tip />} />
        <Bar dataKey="rate" radius={[5, 5, 0, 0]} maxBarSize={26} minPointSize={2}>
          {data.map((p, i) => <Cell key={i} fill={rawRate(p.rate)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeeksChart({ weeks, height = 200 }) {
  const data = weeks.map((w) => ({ ...w, label: dayjs(w.weekStart).format('D MMM') }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
        <CartesianGrid stroke="#EEF2F6" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7884' }} tickLine={false} axisLine={false} interval={1} />
        <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fontSize: 11, fill: '#6B7884' }} tickLine={false} axisLine={false} unit="%" />
        <Tooltip cursor={{ fill: '#F2F6F9' }} content={({ active, payload }) => active && payload?.length ? (
          <div className="chart-tip"><b>Week of {dayjs(payload[0].payload.weekStart).format('D MMM')}</b><br />
            {payload[0].payload.expected ? `${payload[0].payload.submitted}/${payload[0].payload.expected} days · ${pct(payload[0].payload.rate)}` : 'Nothing expected'}</div>) : null} />
        <Bar dataKey="rate" radius={[6, 6, 0, 0]} maxBarSize={28}>
          {data.map((w, i) => <Cell key={i} fill={rawRate(w.rate)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PeopleChart({ rows, height }) {
  const data = [...rows].filter((r) => r.range.expected > 0).sort((a, b) => (b.range.rate ?? -1) - (a.range.rate ?? -1))
    .map((r) => ({ name: r.person.name, rate: r.range.rate, s: r.range.submitted, e: r.range.expected }));
  if (!data.length) return <p className="muted small">Nothing to show for this period yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={height || Math.max(160, data.length * 30 + 30)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="#EEF2F6" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#6B7884' }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12.5, fill: '#0F2533' }} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: '#F2F6F9' }} content={({ active, payload }) => active && payload?.length ? (
          <div className="chart-tip"><b>{payload[0].payload.name}</b><br />{payload[0].payload.s}/{payload[0].payload.e} days · {pct(payload[0].payload.rate)}</div>) : null} />
        <Bar dataKey="rate" radius={[0, 6, 6, 0]} barSize={16}>
          {data.map((r, i) => <Cell key={i} fill={rawRate(r.rate)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GroupChips({ groups }) {
  if (!groups?.length) return <span className="tiny muted">—</span>;
  return <span className="row wrap" style={{ gap: 5 }}>{groups.map((g) => <span key={g.id} className="chip" style={{ height: 22, fontSize: 11.5, background: g.color + '1A', color: g.color }}>{g.name}</span>)}</span>;
}
