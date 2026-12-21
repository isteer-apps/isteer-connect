import { useState } from 'react';
import { Send } from 'lucide-react';
import { AutoText, fmtWhen } from './ui';

export const FIELDS = [
  { key: 'activity', label: 'Activity', color: 'var(--brand)', help: 'What meaningful work did you do today?', required: true },
  { key: 'progress', label: 'Progress', color: 'var(--d-sub)', help: 'What moved forward because of it?' },
  { key: 'outcome', label: 'Outcome', color: 'var(--orange)', help: 'What did you achieve or can you show? If none, say so.' },
  { key: 'challenges', label: 'Challenges / support needed', color: 'var(--d-miss)', help: 'What is blocking you or needs help?' }
];

/** Read-only view of one day's Activity, Progress, Outcome and Challenges. */
export function ApoView({ entry }) {
  return (
    <div className="apo">
      {FIELDS.map((f) => (
        <div key={f.key} className="apo-sec">
          <h4><i style={{ background: f.color }} />{f.label}</h4>
          {entry?.[f.key] ? <div className="txt">{entry[f.key]}</div> : <div className="none">Nothing added</div>}
        </div>
      ))}
    </div>
  );
}

/** Feedback thread. `mine(comment)` decides which side a bubble sits on. */
export function Thread({ comments, mine, onSend, placeholder = 'Write a message…', emptyText }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try { await onSend(t); setText(''); } finally { setBusy(false); }
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="thread">
        {comments.length === 0 && emptyText && <p className="muted small">{emptyText}</p>}
        {comments.map((c) => (
          <div key={c.id} className={'bubble ' + (mine(c) ? 'me' : 'them')}>
            {!mine(c) && <div className="tiny bold" style={{ color: 'var(--brand-700)', marginBottom: 2 }}>{c.author.name}{c.fromAdmin ? ' · Admin' : ''}</div>}
            {c.body}
            <div className="meta">{fmtWhen(c.createdAt)}</div>
          </div>
        ))}
      </div>
      {onSend && (
        <div className="composer">
          <AutoText value={text} onChange={setText} minRows={1} placeholder={placeholder} maxLength={2000}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }} aria-label="Message" />
          <button className="btn" style={{ height: 44, width: 46, padding: 0 }} onClick={send} disabled={!text.trim() || busy} aria-label="Send">
            {busy ? <span className="spinner" /> : <Send size={18} />}
          </button>
        </div>
      )}
    </div>
  );
}
