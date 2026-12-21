import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, CalendarX2, Flame, MessageSquare, MoreHorizontal, Palmtree, Sun } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '@shared/api';
import { ApoView, Thread } from '@shared/Apo';
import { Legend, MonthCalendar, STATUS } from '@shared/Calendar';
import { useAuth } from '@shared/auth';
import { Avatar, Dropdown, ErrorBox, Modal, fmtDayLong, fmtTime, pct, useLoad, useToast } from '@shared/ui';
import { useAdmin } from '../state';
import { GroupChips, Kpi, WeeksChart } from '../parts';

export default function Person() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { reloadUnread } = useAdmin();
  const initialDay = params.get('d');
  const [month, setMonth] = useState(initialDay ? initialDay.slice(0, 7) : dayjs().format('YYYY-MM'));
  const [selected, setSelected] = useState(initialDay || null);
  const [dialog, setDialog] = useState(null);
  const p = useLoad(() => api(`/pulse/admin/people/${id}?month=${month}`), [id, month]);
  const d = p.data;
  const row = d?.row;

  // Pick a sensible day to show: the one in the link, else today (or the latest update this month)
  useEffect(() => {
    if (!d || selected) return;
    const today = dayjs().format('YYYY-MM-DD');
    const pick = d.days.find((c) => c.date === today && c.status !== 'FUTURE') || [...d.entries].reverse()[0];
    if (pick) setSelected(pick.date);
  }, [d, selected]);

  const commented = useMemo(() => new Set(), []);
  const setDay = (date) => { setSelected(date); setParams(date ? { d: date } : {}, { replace: true }); };

  const patch = async (body, msg) => {
    try { await api(`/pulse/admin/people/${id}`, { method: 'PATCH', body }); toast(msg); p.reload(true); }
    catch (e) { toast(e.message, 'error'); }
  };

  if (p.error && !d) return <ErrorBox error={p.error} onRetry={p.reload} />;
  if (!d) return <div className="col" style={{ gap: 16 }}><div className="skeleton" style={{ height: 80 }} /><div className="person-split"><div className="skeleton" style={{ height: 460 }} /><div className="skeleton" style={{ height: 460 }} /></div></div>;

  return (
    <div>
      <Link to="/people" className="btn ghost sm" style={{ marginLeft: -10, marginBottom: 10 }}><ArrowLeft size={16} />People</Link>
      <div className="ph" style={{ alignItems: 'center' }}>
        <div className="person-head">
          <Avatar person={row.person} size={58} />
          <div>
            <h1 className="row" style={{ gap: 10 }}>{row.person.name}{!row.active && <span className="chip">Stopped</span>}{row.admin && <span className="chip info">Admin</span>}</h1>
            <p className="sub">{row.person.email}{row.start ? ` · reporting since ${dayjs(row.start).format('D MMM YYYY')}` : ''}</p>
            <div style={{ marginTop: 6 }}><GroupChips groups={row.groups} /></div>
          </div>
        </div>
        <div className="filters">
          <button className="btn outline sm" onClick={() => setDialog('messages')}><MessageSquare size={15} />Message{row.unreadMessages > 0 ? ` (${row.unreadMessages})` : ''}</button>
          <Dropdown trigger={({ toggle }) => <button className="icon-btn" onClick={toggle} aria-label="More"><MoreHorizontal size={20} /></button>}>
            <button onClick={() => setDialog('start')}><CalendarCheck size={16} />Change start date</button>
            {row.active
              ? <button onClick={() => patch({ active: false }, 'Stopped tracking ' + row.person.name)}><CalendarX2 size={16} />Stop tracking</button>
              : <button onClick={() => patch({ active: true }, 'Tracking ' + row.person.name + ' again')}><CalendarCheck size={16} />Resume tracking</button>}
          </Dropdown>
        </div>
      </div>

      <div className="kpis">
        <Kpi label="Last 30 days" value={pct(d.last30.rate)} note={`${d.last30.submitted}/${d.last30.expected} working days`} bar={d.last30.rate ?? undefined} />
        <Kpi icon={<Flame size={15} color="var(--orange)" />} label="Current streak" value={d.last30.streak} note="working days in a row" />
        <Kpi label="Missed (30 days)" value={<span style={{ color: d.last30.missed ? 'var(--danger)' : undefined }}>{d.last30.missed}</span>} note="weekdays without an update" />
        <Kpi icon={<Sun size={15} />} label="Weekend / holiday updates" value={d.allTime.extra} note="since they started" />
        <Kpi icon={<Palmtree size={15} />} label="Leave days" value={d.allTime.leave} note="since they started" />
      </div>

      <div className="person-split">
        <div className="stack">
          <div className="card pad big-cal">
            <MonthCalendar month={month} days={d.days} today={dayjs().format('YYYY-MM-DD')} onMonth={(m) => { setMonth(m); }}
              selected={selected} commented={commented} minMonth={row.start ? row.start.slice(0, 7) : undefined}
              maxMonth={dayjs().add(3, 'month').format('YYYY-MM')}
              canPick={(c) => !['NOT_STARTED'].includes(c.status) && !(c.status === 'FUTURE')}
              onPick={(c) => setDay(c.date)} />
            <Legend keys={['SUBMITTED', 'MISSED', 'EXTRA', 'LEAVE', 'HOLIDAY', 'PENDING', 'WEEKEND']} />
          </div>
          <div className="card">
            <div className="card-h"><h3>Weekly trend</h3><span className="tiny muted">last 12 weeks</span></div>
            <div className="card-b"><WeeksChart weeks={d.weeks} /></div>
          </div>
        </div>
        <div className="day-panel">
          {selected ? <DayPanel userId={id} date={selected} onChanged={() => { p.reload(true); reloadUnread(); }} /> : (
            <div className="card empty"><CalendarCheck size={30} /><p className="bold" style={{ color: 'var(--ink)' }}>Pick a day</p><p className="small">Tap a day in the calendar to read the update and leave feedback.</p></div>
          )}
        </div>
      </div>

      {dialog === 'messages' && <MessagesDialog userId={id} name={row.person.name} onClose={() => { setDialog(null); p.reload(true); reloadUnread(); }} />}
      {dialog === 'start' && <StartDialog start={row.start} onClose={() => setDialog(null)} onSave={(s) => patch({ start: s }, 'Start date updated')} />}
    </div>
  );
}

function DayPanel({ userId, date, onChanged }) {
  const { user } = useAuth();
  const day = useLoad(async () => { const r = await api(`/pulse/admin/people/${userId}/days/${date}`); return r; }, [userId, date]);
  const d = day.data;
  useEffect(() => { if (d) onChanged?.(); }, [d?.date]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = d && STATUS[d.status];
  return (
    <div className="card">
      <div className="card-h" style={{ alignItems: 'flex-start' }}>
        <div><h3>{fmtDayLong(date)}</h3>
          {st && <span className="chip" style={{ marginTop: 6, background: st.bg, color: st.color }}>{st.label}{d.holiday ? ` · ${d.holiday.name}` : ''}</span>}</div>
        {d?.entry?.kind === 'REPORT' && <span className="tiny muted" style={{ textAlign: 'right' }}>Sent {fmtTime(d.entry.submittedAt)}{d.entry.editCount ? <><br />edited {d.entry.editCount}×</> : ''}</span>}
      </div>
      <div className="card-b">
        {day.error && !d ? <ErrorBox error={day.error} onRetry={day.reload} /> : !d ? <div className="skeleton" style={{ height: 240 }} /> : (
          <div className="col" style={{ gap: 18 }}>
            {d.entry?.kind === 'REPORT' ? <ApoView entry={d.entry} />
              : d.entry?.kind === 'LEAVE' ? <p className="row muted"><Palmtree size={17} />Marked as leave.</p>
                : <p className="muted">{d.status === 'MISSED' ? 'No update was submitted for this day.' : d.status === 'PENDING' ? 'Not submitted yet. Updates are accepted until midnight.' : 'No update for this day.'}</p>}
            <div className="divider" />
            <div>
              <p className="label" style={{ marginBottom: 10 }}><MessageSquare size={14} />Feedback</p>
              <Thread comments={d.comments} mine={(c) => c.fromAdmin && c.author.id === user.id}
                emptyText="Leave feedback, a question or a word of encouragement. They'll get a notification."
                placeholder="Write feedback…"
                onSend={async (body) => {
                  const c = await api(`/pulse/admin/people/${userId}/comments`, { method: 'POST', body: { date, body } });
                  day.setData((x) => ({ ...x, comments: [...x.comments, c] }));
                }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MessagesDialog({ userId, name, onClose }) {
  const { user } = useAuth();
  const t = useLoad(() => api(`/pulse/admin/people/${userId}/messages`), [userId]);
  return (
    <Modal title={`Messages with ${name}`} onClose={onClose}>
      {!t.data ? <div className="skeleton" style={{ height: 160 }} /> : (
        <Thread comments={t.data.comments} mine={(c) => c.fromAdmin && c.author.id === user.id} emptyText="No messages yet."
          onSend={async (body) => {
            const c = await api(`/pulse/admin/people/${userId}/comments`, { method: 'POST', body: { date: null, body } });
            t.setData((x) => ({ ...x, comments: [...x.comments, c] }));
          }} />
      )}
    </Modal>
  );
}

function StartDialog({ start, onClose, onSave }) {
  const [v, setV] = useState(start || dayjs().format('YYYY-MM-DD'));
  return (
    <Modal title="Change start date" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={async () => { await onSave(v); onClose(); }}>Save</button></>}>
      <div className="field">
        <label className="label" htmlFor="sd">First day this person is expected to report</label>
        <input id="sd" type="date" className="input" value={v} onChange={(e) => setV(e.target.value)} />
        <span className="hint">Days before this date are never counted as missed.</span>
      </div>
    </Modal>
  );
}
