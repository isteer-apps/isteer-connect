import dayjs from 'dayjs';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const STATUS = {
  SUBMITTED: { label: 'Submitted', color: 'var(--d-sub)', bg: 'var(--d-sub-bg)' },
  EXTRA: { label: 'Weekend / holiday update', color: 'var(--d-extra)', bg: 'var(--d-extra-bg)' },
  MISSED: { label: 'Missed', color: 'var(--d-miss)', bg: 'var(--d-miss-bg)' },
  LEAVE: { label: 'Leave', color: 'var(--d-leave)', bg: 'var(--d-leave-bg)' },
  HOLIDAY: { label: 'Holiday', color: 'var(--d-hol)', bg: 'var(--d-hol-bg)' },
  PENDING: { label: 'Due today', color: 'var(--brand)', bg: '#fff' },
  WEEKEND: { label: 'Weekend', color: 'var(--ink-4)', bg: 'var(--d-week-bg)' },
  FUTURE: { label: 'Upcoming', color: 'var(--ink-4)', bg: '#fff' },
  NOT_STARTED: { label: 'Before start', color: 'var(--ink-4)', bg: '#FAFBFC' }
};

/**
 * Month calendar. Missed weekdays are red; Saturdays/Sundays are never red, and updates sent on a
 * weekend or holiday get their own colour.
 */
export function MonthCalendar({ month, days, today, onMonth, onPick, selected, commented = new Set(), canPick, maxMonth, minMonth }) {
  const m = dayjs(month + '-01');
  const lead = (m.day() + 6) % 7; // Monday first
  const prevOk = !minMonth || m.subtract(1, 'month').format('YYYY-MM') >= minMonth;
  const nextOk = !maxMonth || m.add(1, 'month').format('YYYY-MM') <= maxMonth;
  return (
    <div className="cal">
      <div className="cal-head">
        <button className="icon-btn" disabled={!prevOk} onClick={() => onMonth(m.subtract(1, 'month').format('YYYY-MM'))} aria-label="Previous month"><ChevronLeft size={20} /></button>
        <h3>{m.format('MMMM YYYY')}</h3>
        <button className="icon-btn" disabled={!nextOk} onClick={() => onMonth(m.add(1, 'month').format('YYYY-MM'))} aria-label="Next month"><ChevronRight size={20} /></button>
      </div>
      <div className="cal-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={'b' + i} className="cal-day blank" />)}
        {days.map((c) => {
          const pickable = canPick ? canPick(c) : true;
          const n = Number(c.date.slice(8));
          return (
            <button key={c.date} type="button"
              className={['cal-day', c.status, pickable ? 'clickable' : '', c.date === today ? 'today' : '', c.date === selected ? 'selected' : ''].join(' ')}
              onClick={() => pickable && onPick?.(c)} disabled={!pickable}
              title={`${dayjs(c.date).format('ddd D MMM')} · ${STATUS[c.status]?.label || ''}${c.preview ? ' · ' + c.preview : ''}`}
              aria-label={`${dayjs(c.date).format('dddd D MMMM')}: ${STATUS[c.status]?.label || ''}`}>
              {n}
              {commented.has(c.date) && <span className="c-dot" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Legend({ keys = ['SUBMITTED', 'MISSED', 'EXTRA', 'LEAVE', 'HOLIDAY', 'PENDING'] }) {
  return (
    <div className="legend">
      {keys.map((k) => (
        <span key={k}>
          <i style={k === 'PENDING' ? { border: '2px dashed var(--brand)', background: '#fff' }
            : k === 'LEAVE' ? { background: 'repeating-linear-gradient(135deg,#D5DDE5 0 3px,#F1F4F7 3px 6px)' }
              : { background: STATUS[k].color }} />
          {STATUS[k].label}
        </span>
      ))}
    </div>
  );
}

export function WeekStrip({ days }) {
  return (
    <span className="wk" aria-label="This week">
      {days.map((d) => <i key={d.date} className={d.status} title={`${dayjs(d.date).format('ddd D MMM')}: ${STATUS[d.status]?.label}`} />)}
    </span>
  );
}
