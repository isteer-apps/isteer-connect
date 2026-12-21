import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Palmtree } from 'lucide-react';
import dayjs from 'dayjs';
import { api } from '@shared/api';
import { ApoView, Thread } from '@shared/Apo';
import { STATUS } from '@shared/Calendar';
import { useAuth } from '@shared/auth';
import { ErrorBox, fmtDayLong, fmtTime, useLoad, useToast } from '@shared/ui';

export default function Day({ onChange }) {
  const { date } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const day = useLoad(async () => { const r = await api(`/pulse/days/${date}`); onChange?.(); return r; }, [date]);
  const d = day.data;
  const isToday = date === dayjs().format('YYYY-MM-DD');
  const st = d && STATUS[d.status];

  return (
    <div>
      <button className="btn ghost sm" style={{ marginLeft: -10, marginBottom: 8 }} onClick={() => (window.history.length > 1 ? nav(-1) : nav('/calendar'))}><ArrowLeft size={16} />Back</button>
      <div className="page-title" style={{ alignItems: 'flex-start' }}>
        <div><h1 style={{ fontSize: 22 }}>{fmtDayLong(date)}</h1>
          {st && <span className="chip" style={{ marginTop: 8, background: st.bg, color: st.color }}>{st.label}{d.holiday ? ` · ${d.holiday.name}` : ''}</span>}</div>
      </div>
      {day.error && !d ? <ErrorBox error={day.error} onRetry={day.reload} /> : !d ? <div className="skeleton" style={{ height: 320 }} /> : (
        <div className="col" style={{ gap: 14 }}>
          <div className="card pad">
            {d.entry?.kind === 'REPORT' ? (
              <>
                <p className="small muted" style={{ marginBottom: 14 }}>Submitted at {fmtTime(d.entry.submittedAt)}{d.entry.editCount ? ` · edited ${d.entry.editCount}×` : ''}</p>
                <ApoView entry={d.entry} />
              </>
            ) : d.entry?.kind === 'LEAVE' ? (
              <div className="col" style={{ gap: 10 }}>
                <p className="row"><Palmtree size={18} color="var(--d-leave)" /> Marked as leave.</p>
                {date >= dayjs().format('YYYY-MM-DD') && (
                  <button className="btn soft sm" style={{ alignSelf: 'flex-start' }} onClick={async () => {
                    await api(`/pulse/leave/${date}`, { method: 'DELETE' }); toast('Leave removed'); day.reload(true);
                  }}>Remove leave</button>
                )}
              </div>
            ) : (
              <div className="col" style={{ gap: 8 }}>
                <p className="muted">No update for this day.</p>
                {isToday && <Link to="/" className="btn soft sm" style={{ alignSelf: 'flex-start' }}>Write today&apos;s update</Link>}
              </div>
            )}
          </div>
          {(d.comments.length > 0 || d.entry) && (
            <div className="card pad">
              <h3 style={{ marginBottom: 12 }}>Feedback</h3>
              <Thread comments={d.comments} mine={(c) => c.author.id === user.id}
                emptyText="No feedback yet. You'll get a notification when an admin comments."
                placeholder="Reply to your admin…"
                onSend={date <= dayjs().format('YYYY-MM-DD') ? async (body) => {
                  const c = await api('/pulse/comments', { method: 'POST', body: { date, body } });
                  day.setData((x) => ({ ...x, comments: [...x.comments, c] }));
                } : null} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
