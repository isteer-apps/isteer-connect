import { useEffect, useState } from 'react';
import { Bell, CalendarPlus, Plus, Trash2, UserPlus } from 'lucide-react';
import dayjs from 'dayjs';
import { api, VERSION } from '@shared/api';
import { useAuth } from '@shared/auth';
import { disablePush, enablePush, pushEnabled } from '@shared/push';
import { Avatar, Confirm, ErrorBox, useLoad, useToast } from '@shared/ui';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const hourLabel = (h) => dayjs().hour(h).minute(0).format('h:mm A');

export default function Settings() {
  return (
    <div style={{ maxWidth: 980 }}>
      <div className="ph"><div><h1>Settings</h1><p className="sub">Weekly report, reminders, holidays and who can use this dashboard.</p></div></div>
      <div className="card" style={{ padding: '0 22px' }}>
        <ReportSettings />
        <Holidays />
        <Admins />
        <MyNotifications />
      </div>
      <div className="credit">iSteer Pulse Admin · version {VERSION}<br />Built with <span className="heart">❤️</span> by Murari</div>
    </div>
  );
}

function ReportSettings() {
  const toast = useToast();
  const s = useLoad(() => api('/pulse/admin/settings'), []);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (s.data) setF(s.data); }, [s.data]);
  if (s.error && !s.data) return <div className="set-sec"><ErrorBox error={s.error} onRetry={s.reload} /></div>;
  if (!f) return <div className="set-sec"><div className="skeleton" style={{ height: 120 }} /></div>;
  const save = async () => {
    setBusy(true);
    try { const r = await api('/pulse/admin/settings', { method: 'PUT', body: f }); setF(r); toast('Settings saved'); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const dirty = JSON.stringify(f) !== JSON.stringify(s.data);
  return (
    <>
      <section className="set-sec">
        <div><h3>Weekly report</h3><p className="small muted">An email with everyone&apos;s week, the challenges raised and a CSV of all updates. It covers the 7 days before the send day.</p></div>
        <div className="col" style={{ gap: 14 }}>
          <div className="field"><label className="label" htmlFor="rr">Send to</label>
            <input id="rr" className="input" value={f.reportRecipients} onChange={(e) => setF({ ...f, reportRecipients: e.target.value })} placeholder="name@isteer.com, manager@isteer.com" />
            <span className="hint">Separate emails with commas.</span></div>
          <div className="row wrap" style={{ gap: 12 }}>
            <div className="field" style={{ minWidth: 180 }}><label className="label" htmlFor="rd">Day</label>
              <select id="rd" className="select" value={f.reportDay} onChange={(e) => setF({ ...f, reportDay: e.target.value })}>
                {DAYS.map((d) => <option key={d} value={d}>{d[0] + d.slice(1).toLowerCase()}</option>)}</select></div>
            <div className="field" style={{ minWidth: 150 }}><label className="label" htmlFor="rh">Time (India)</label>
              <select id="rh" className="select" value={f.reportHour} onChange={(e) => setF({ ...f, reportHour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</select></div>
          </div>
        </div>
      </section>
      <section className="set-sec">
        <div><h3>Daily reminder</h3><p className="small muted">A push notification on workdays to people who haven&apos;t submitted yet.</p></div>
        <div className="col" style={{ gap: 14 }}>
          <label className="row" style={{ cursor: 'pointer' }}>
            <button type="button" className={'toggle ' + (f.reminderEnabled ? 'on' : '')} onClick={() => setF({ ...f, reminderEnabled: !f.reminderEnabled })} aria-pressed={f.reminderEnabled} aria-label="Daily reminder" />
            <span className="small bold">{f.reminderEnabled ? 'On' : 'Off'}</span>
          </label>
          {f.reminderEnabled && (
            <div className="field" style={{ maxWidth: 200 }}><label className="label" htmlFor="mh">Send at</label>
              <select id="mh" className="select" value={f.reminderHour} onChange={(e) => setF({ ...f, reminderHour: Number(e.target.value) })}>
                {Array.from({ length: 12 }, (_, i) => i + 12).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</select></div>
          )}
          <div className="row"><button className="btn" disabled={!dirty || busy} onClick={save}>{busy && <span className="spinner" />}Save changes</button>
            {dirty && <button className="btn ghost" onClick={() => setF(s.data)}>Discard</button>}</div>
        </div>
      </section>
    </>
  );
}

function Holidays() {
  const toast = useToast();
  const [year, setYear] = useState(dayjs().year());
  const h = useLoad(() => api(`/pulse/admin/holidays?year=${year}`), [year]);
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const add = async () => {
    try { await api('/pulse/admin/holidays', { method: 'POST', body: { date, name } }); setDate(''); setName(''); h.reload(true); toast('Holiday added'); }
    catch (e) { toast(e.message, 'error'); }
  };
  return (
    <section className="set-sec">
      <div><h3>Holidays</h3><p className="small muted">Company holidays are never counted as missed. Updates sent on a holiday show in the weekend colour.</p></div>
      <div className="col" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'flex-end' }}>
          <div className="field"><label className="label" htmlFor="hd">Date</label><input id="hd" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="field grow" style={{ minWidth: 180 }}><label className="label" htmlFor="hn">Name</label><input id="hn" className="input" value={name} maxLength={80} placeholder="e.g. Diwali" onChange={(e) => setName(e.target.value)} /></div>
          <button className="btn" disabled={!date || !name.trim()} onClick={add} style={{ height: 46 }}><CalendarPlus size={16} />Add</button>
        </div>
        <div className="row between"><span className="label">{year}</span>
          <div className="seg">{[year - 1, year, year + 1].map((y) => <button key={y} className={y === year ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>)}</div></div>
        {!h.data ? <div className="skeleton" style={{ height: 60 }} /> : h.data.length === 0 ? <p className="muted small">No holidays added for {year}.</p> : (
          <div className="card" style={{ boxShadow: 'none' }}>
            {h.data.map((x) => (
              <div key={x.date} className="row between" style={{ padding: '9px 14px', borderBottom: '1px solid var(--line-2)' }}>
                <span><b className="small">{dayjs(x.date).format('ddd, D MMM')}</b> <span className="small muted">· {x.name}</span></span>
                <button className="icon-btn" aria-label="Remove holiday" onClick={async () => { await api(`/pulse/admin/holidays/${x.date}`, { method: 'DELETE' }); h.reload(true); }}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Admins() {
  const toast = useToast();
  const { user } = useAuth();
  const list = useLoad(() => api('/pulse/admin/admins'), []);
  const [email, setEmail] = useState('');
  const [rm, setRm] = useState(null);
  const add = async () => {
    try { await api('/pulse/admin/admins', { method: 'POST', body: { email: email.trim() } }); setEmail(''); list.reload(true); toast('Admin added'); }
    catch (e) { toast(e.message, 'error'); }
  };
  return (
    <section className="set-sec">
      <div><h3>Admins</h3><p className="small muted">Admins can see everyone&apos;s updates, give feedback and change these settings. They sign in at this address with their iSteer email.</p></div>
      <div className="col" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" placeholder="colleague@isteer.com" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && email && add()} />
          <button className="btn" disabled={!email.trim()} onClick={add}><UserPlus size={16} />Add</button>
        </div>
        <span className="hint" style={{ marginTop: -6 }}>They need to have signed in to Pulse (or iSteer Connect) once.</span>
        {!list.data ? <div className="skeleton" style={{ height: 60 }} /> : (
          <div className="plist">
            {list.data.map((p) => (
              <div key={p.id} className="pitem">
                <Avatar person={p} size={32} />
                <span className="grow"><span className="small bold" style={{ display: 'block' }}>{p.name}{p.id === user.id ? ' (you)' : ''}</span><span className="tiny muted">{p.email}</span></span>
                {list.data.length > 1 && <button className="btn ghost sm" onClick={() => setRm(p)}>Remove</button>}
              </div>
            ))}
          </div>
        )}
      </div>
      {rm && <Confirm title={`Remove ${rm.name} as admin?`} text="They will lose access to this dashboard. Their own daily updates are not affected." confirmText="Remove" danger
        onConfirm={async () => { await api(`/pulse/admin/admins/${rm.id}`, { method: 'DELETE' }); list.reload(true); toast('Admin removed'); }} onClose={() => setRm(null)} />}
    </section>
  );
}

function MyNotifications() {
  const toast = useToast();
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushEnabled().then(setOn).catch(() => setOn(false)); }, []);
  return (
    <section className="set-sec">
      <div><h3>My notifications</h3><p className="small muted">Get a push notification on this device when someone replies or contacts the admins.</p></div>
      <div className="row">
        <Bell size={18} color="var(--ink-3)" />
        <span className="grow small">{on ? 'On for this device' : 'Off for this device'}</span>
        <button className={'btn sm ' + (on ? 'outline' : '')} disabled={busy || on === null} onClick={async () => {
          setBusy(true);
          try { if (on) { await disablePush(); setOn(false); } else { await enablePush(); setOn(true); toast('Notifications are on'); } }
          catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
        }}>{on ? 'Turn off' : <><Plus size={15} />Turn on</>}</button>
      </div>
    </section>
  );
}
