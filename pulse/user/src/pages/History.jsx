import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { api } from '@shared/api';
import { Legend, MonthCalendar } from '@shared/Calendar';
import { ErrorBox, pct, rateTone, useLoad } from '@shared/ui';

export default function History() {
  const nav = useNavigate();
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const cal = useLoad(() => api(`/pulse/calendar?month=${month}`), [month]);
  const d = cal.data;
  return (
    <div>
      <div className="page-title"><h1>My calendar</h1></div>
      {cal.error && !d ? <ErrorBox error={cal.error} onRetry={cal.reload} /> : (
        <>
          <div className="card pad" style={{ marginBottom: 14 }}>
            {d ? (
              <MonthCalendar month={month} days={d.days} today={d.today} onMonth={setMonth}
                maxMonth={dayjs(d.today).add(3, 'month').format('YYYY-MM')}
                minMonth={d.start ? d.start.slice(0, 7) : month}
                canPick={(c) => !['FUTURE', 'WEEKEND', 'NOT_STARTED'].includes(c.status) || c.status === 'LEAVE'}
                onPick={(c) => nav(`/day/${c.date}`)} />
            ) : <div className="skeleton" style={{ height: 360 }} />}
            <Legend />
          </div>
          {d && (
            <div className="stats3">
              <div className="stat"><div className="v">{d.stats.submitted}<span className="muted" style={{ fontSize: 15 }}>/{d.stats.expected}</span></div><div className="l">days submitted</div></div>
              <div className="stat"><div className="v" style={{ color: rateTone(d.stats.rate) === 'bad' ? 'var(--danger)' : undefined }}>{pct(d.stats.rate)}</div><div className="l">this month</div></div>
              <div className="stat"><div className="v">{d.stats.extra}</div><div className="l">weekend updates</div></div>
            </div>
          )}
          <p className="tiny muted">Saturdays and Sundays are never counted as missed. Tap a day to see your update and any feedback.</p>
        </>
      )}
    </div>
  );
}
