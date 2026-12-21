import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarOff, CheckCircle2, Clock, Flame, Lock, Palmtree, Pencil, Sun } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '@shared/api';
import { ApoView, FIELDS } from '@shared/Apo';
import { AutoText, ErrorBox, Modal, fmtDayLong, fmtTime, pct, useLoad, useNow, useToast } from '@shared/ui';

const empty = { activity: '', progress: '', outcome: '', challenges: '' };
const draftKey = (date) => `isteer.pulse.draft.${date}`;

/** Keeps "- " bullets going when you press Enter, like a notes app. Uses the browser's own text insertion so the cursor and undo stay right. */
function bulletKeys(e) {
  if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
  const el = e.target;
  const value = el.value;
  const pos = el.selectionStart;
  const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
  const line = value.slice(lineStart, pos);
  const m = /^(\s*)([-•*]|\d+[.)])\s+/.exec(line);
  if (!m) return;
  e.preventDefault();
  if (line.trim() === m[2]) { // Enter on an empty bullet ends the list
    el.setSelectionRange(lineStart, pos);
    if (!document.execCommand('insertText', false, '')) { el.setRangeText('', lineStart, pos, 'end'); el.dispatchEvent(new Event('input', { bubbles: true })); }
    return;
  }
  const num = /^\d+/.exec(m[2]);
  const marker = num ? `${Number(num[0]) + 1}${m[2].slice(num[0].length)}` : m[2];
  const insert = `\n${m[1]}${marker} `;
  if (!document.execCommand('insertText', false, insert)) {
    el.setRangeText(insert, pos, el.selectionEnd, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

export default function Today({ onChange }) {
  const toast = useToast();
  const me = useLoad(() => api('/pulse/me'), []);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const now = useNow(15000);
  const loadedFor = useRef(null);

  const d = me.data;
  const entry = d?.todayEntry;
  const isReport = entry?.kind === 'REPORT';
  const onLeave = entry?.kind === 'LEAVE';

  // Load the saved draft for today (or the submitted text when editing)
  useEffect(() => {
    if (!d || loadedFor.current === d.today) return;
    loadedFor.current = d.today;
    if (isReport) return;
    try { const s = localStorage.getItem(draftKey(d.today)); if (s) setForm({ ...empty, ...JSON.parse(s) }); } catch { /* ignore */ }
  }, [d, isReport]);

  // Autosave the draft while typing
  useEffect(() => {
    if (!d || isReport && !editing) return;
    const t = setTimeout(() => { try { localStorage.setItem(draftKey(d.today), JSON.stringify(form)); } catch { /* ignore */ } }, 400);
    return () => clearTimeout(t);
  }, [form, d, isReport, editing]);

  const deadline = d ? dayjs(d.deadline) : null;
  const left = deadline ? deadline.diff(dayjs(now), 'minute') : 0;
  const editLeft = entry?.editableUntil ? dayjs(entry.editableUntil).diff(dayjs(now), 'second') : 0;
  const canEdit = isReport && editLeft > 0;
  const closed = d && d.today !== dayjs(now).format('YYYY-MM-DD') && dayjs(now).isAfter(deadline);

  useEffect(() => { if (editing && !canEdit) setEditing(false); }, [editing, canEdit]);
  useEffect(() => { if (closed) me.reload(true); }, [closed]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e?.preventDefault();
    if (!form.activity.trim()) { setError('Please add at least your activity for today.'); return; }
    setError(null); setSaving(true);
    try {
      const saved = await api('/pulse/today', { method: 'PUT', body: form });
      try { localStorage.removeItem(draftKey(d.today)); } catch { /* ignore */ }
      me.setData((x) => ({ ...x, todayEntry: saved }));
      setEditing(false);
      toast(editing ? 'Update saved' : 'Submitted. Nice work today!');
      me.reload(true); onChange?.();
    } catch (err) { setError(err.message); if (err.status === 409) me.reload(true); } finally { setSaving(false); }
  };

  const startEdit = () => {
    setForm({ activity: entry.activity || '', progress: entry.progress || '', outcome: entry.outcome || '', challenges: entry.challenges || '' });
    setEditing(true);
  };

  const stats = useMemo(() => d && [
    { v: d.last30.streak, l: 'day streak', icon: <Flame size={15} color="var(--orange)" /> },
    { v: `${d.thisWeek.submitted}/${Math.max(d.thisWeek.expected, d.thisWeek.submitted)}`, l: 'this week' },
    { v: pct(d.last30.rate), l: 'last 30 days' }
  ], [d]);

  if (me.loading && !d) return <TodaySkeleton />;
  if (me.error && !d) return <ErrorBox error={me.error} onRetry={me.reload} />;

  const timeChip = left > 0
    ? <span className={'chip ' + (left < 120 ? 'warn' : '')}><Clock size={13} />Closes at midnight · {left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`} left</span>
    : null;

  return (
    <div>
      <div className="day-hero">
        <span className="eyebrow">Today</span>
        <h1>{fmtDayLong(d.today)}</h1>
        <div className="statusbar">
          {isReport ? <span className="chip ok"><CheckCircle2 size={13} />Submitted {fmtTime(entry.submittedAt)}</span>
            : onLeave ? <span className="chip"><Palmtree size={13} />On leave</span>
              : <span className="chip info">Not submitted yet</span>}
          {!isReport && timeChip}
        </div>
      </div>

      <div className="stats3">
        {stats.map((s) => <div key={s.l} className="stat"><div className="v row" style={{ gap: 6 }}>{s.icon}{s.v}</div><div className="l">{s.l}</div></div>)}
      </div>

      {d.todayHoliday && !isReport && <div className="banner warn"><Sun size={18} /><div><b>{d.todayHoliday.name}</b> · It&apos;s a holiday, so an update is optional today.</div></div>}
      {d.todayIsWeekend && !d.todayHoliday && !isReport && <div className="banner violet"><Sun size={18} /><div>It&apos;s the weekend, so an update is optional. If you worked today, you can still add it.</div></div>}

      {onLeave && !editing && (
        <div className="card pad" style={{ marginBottom: 14 }}>
          <div className="done-head"><div className="done-ic" style={{ background: 'var(--d-leave-bg)', color: 'var(--d-leave)' }}><Palmtree size={20} /></div>
            <div className="grow"><h3>You&apos;re on leave today</h3><p className="muted small">Enjoy your day. If you worked after all, just fill in the update below.</p></div></div>
          <button className="btn soft sm" style={{ marginTop: 12 }} onClick={async () => { await api(`/pulse/leave/${d.today}`, { method: 'DELETE' }); me.reload(true); }}>Remove leave</button>
        </div>
      )}

      {isReport && !editing ? (
        <div className="card">
          <div className="card-b" style={{ paddingTop: 18 }}>
            <div className="done-head" style={{ marginBottom: 16 }}>
              <div className="done-ic"><CheckCircle2 size={22} /></div>
              <div className="grow">
                <h3>Today&apos;s update is in</h3>
                <p className="muted small">
                  Submitted at {fmtTime(entry.submittedAt)}{entry.editCount > 0 ? ` · edited ${entry.editCount}×` : ''}
                </p>
              </div>
              {canEdit
                ? <button className="btn outline sm" onClick={startEdit}><Pencil size={15} />Edit · {Math.min(60, Math.ceil(editLeft / 60))} min left</button>
                : <span className="chip" title="Edits are allowed for 1 hour after submitting"><Lock size={12} />Locked</span>}
            </div>
            <ApoView entry={entry} />
            <div className="divider" style={{ margin: '16px 0 10px' }} />
            <Link to={`/day/${d.today}`} className="small bold">See feedback for today →</Link>
          </div>
        </div>
      ) : closed ? (
        <div className="card pad"><p className="bold">Today has closed</p><p className="muted small">Updates are accepted until midnight. Refresh to start the new day.</p></div>
      ) : (
        <form className="card" onSubmit={submit}>
          <div className="card-b apo-form" style={{ paddingTop: 18 }}>
            {editing && <div className="banner info" style={{ margin: 0 }}><Pencil size={17} /><div>You&apos;re editing today&apos;s update · {Math.min(60, Math.max(0, Math.ceil(editLeft / 60)))} min left to make changes.</div></div>}
            {FIELDS.map((f) => (
              <div key={f.key} className="field apo-field">
                <label className="label" htmlFor={f.key}>
                  <i style={{ background: f.color }} />{f.label}{f.required && <span className="req">*</span>}
                  <span className="count">{form[f.key].length > 3200 ? `${form[f.key].length}/4000` : ''}</span>
                </label>
                <span className="hint" style={{ marginTop: -3 }}>{f.help}</span>
                <AutoText id={f.key} value={form[f.key]} minRows={f.key === 'activity' ? 4 : 3} maxLength={4000}
                  onChange={(v) => setForm((x) => ({ ...x, [f.key]: v }))}
                  onKeyDown={bulletKeys}
                  onFocus={() => { if (!form[f.key]) setForm((x) => ({ ...x, [f.key]: '- ' })); }}
                  onBlur={() => { if (form[f.key].trim() === '-') setForm((x) => ({ ...x, [f.key]: '' })); }}
                  placeholder={f.key === 'activity' ? '- Built the login screen\n- Client call with the Acme team' : '- '} />
              </div>
            ))}
            {error && <p className="error-text" role="alert">{error}</p>}
            <div className="form-actions sticky-submit">
              {!editing && !onLeave
                ? <button type="button" className="btn ghost sm" onClick={() => setLeaveOpen(true)}><CalendarOff size={16} />Plan leave</button>
                : editing ? <button type="button" className="btn ghost sm" onClick={() => setEditing(false)}>Cancel</button> : <span />}
              <button className="btn lg" disabled={saving || !form.activity.trim() || form.activity.trim() === '-'} style={{ minWidth: 170, boxShadow: 'var(--shadow-2)' }}>
                {saving ? <span className="spinner" /> : editing ? 'Save changes' : 'Submit update'}
              </button>
            </div>
            <p className="tiny muted" style={{ marginTop: -6 }}>Your draft saves automatically. After submitting you can edit for 1 hour. Updates close at midnight.</p>
          </div>
        </form>
      )}
      {!onLeave && isReport && <div style={{ textAlign: 'center', marginTop: 14 }}><button className="btn ghost sm" onClick={() => setLeaveOpen(true)}><CalendarOff size={16} />Plan upcoming leave</button></div>}
      {leaveOpen && <LeaveModal today={d.today} todayHasReport={isReport} onClose={() => setLeaveOpen(false)} onChanged={() => me.reload(true)} />}
    </div>
  );
}

function LeaveModal({ today, todayHasReport, onClose, onChanged }) {
  const toast = useToast();
  const min = todayHasReport ? dayjs(today).add(1, 'day').format('YYYY-MM-DD') : today;
  const [date, setDate] = useState(min);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const thisMonth = dayjs(today).format('YYYY-MM');
  const nextMonth = dayjs(today).add(1, 'month').format('YYYY-MM');
  const upcoming = useLoad(async () => {
    const [a, b] = await Promise.all([api(`/pulse/calendar?month=${thisMonth}`), api(`/pulse/calendar?month=${nextMonth}`)]);
    return [...a.days, ...b.days].filter((c) => c.status === 'LEAVE' && c.date >= today);
  }, []);
  const add = async () => {
    setBusy(true); setError(null);
    try { await api('/pulse/leave', { method: 'POST', body: { date } }); toast('Leave marked for ' + dayjs(date).format('ddd D MMM')); upcoming.reload(true); onChanged(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async (d0) => { await api(`/pulse/leave/${d0}`, { method: 'DELETE' }); upcoming.reload(true); onChanged(); };
  return (
    <Modal title="Plan leave" onClose={onClose}>
      <div className="col" style={{ gap: 14 }}>
        <p className="muted small">Days marked as leave are not counted as missed. You can mark up to 90 days ahead and remove a leave day until it starts.</p>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field grow"><label className="label" htmlFor="ld">Date</label>
            <input id="ld" type="date" className="input" min={min} max={dayjs(today).add(90, 'day').format('YYYY-MM-DD')} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <button className="btn" disabled={busy || !date} onClick={add} style={{ height: 46 }}>{busy ? <span className="spinner" /> : 'Add'}</button>
        </div>
        {error && <p className="error-text">{error}</p>}
        <div>
          <p className="label" style={{ marginBottom: 8 }}>Upcoming leave</p>
          {upcoming.loading ? <div className="skeleton" style={{ height: 40 }} /> : upcoming.data?.length ? (
            <div className="col" style={{ gap: 6 }}>
              {upcoming.data.map((c) => (
                <div key={c.date} className="row between card" style={{ padding: '8px 12px' }}>
                  <span><Palmtree size={15} style={{ verticalAlign: -2, marginRight: 8, color: 'var(--d-leave)' }} />{dayjs(c.date).format('dddd, D MMM')}</span>
                  <button className="btn ghost sm" onClick={() => remove(c.date)}>Remove</button>
                </div>
              ))}
            </div>
          ) : <p className="muted small">No leave planned.</p>}
        </div>
      </div>
    </Modal>
  );
}

function TodaySkeleton() {
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="skeleton" style={{ height: 22, width: 90 }} />
      <div className="skeleton" style={{ height: 34, width: '70%' }} />
      <div className="stats3">{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 66 }} />)}</div>
      <div className="skeleton" style={{ height: 380 }} />
    </div>
  );
}
