import { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api } from '@shared/api';
import { Thread } from '@shared/Apo';
import { useAuth } from '@shared/auth';
import { ErrorBox, useLoad } from '@shared/ui';

/** "Contact admin": one private thread between the employee and the Pulse admins. */
export default function Messages({ onChange }) {
  const { user } = useAuth();
  const msgs = useLoad(() => api('/pulse/messages'), []);
  useEffect(() => { if (msgs.data) onChange?.(); }, [msgs.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div className="page-title"><h1>Contact admin</h1></div>
      <div className="banner info"><ShieldCheck size={18} /><div>Ask a question, flag a blocker or tell your admin about leave. Only Pulse admins can see this thread.</div></div>
      {msgs.error && !msgs.data ? <ErrorBox error={msgs.error} onRetry={msgs.reload} /> : !msgs.data ? <div className="skeleton" style={{ height: 240 }} /> : (
        <div className="card pad">
          <Thread comments={msgs.data} mine={(c) => c.author.id === user.id} emptyText="No messages yet."
            placeholder="Write to your admin…"
            onSend={async (body) => {
              const c = await api('/pulse/comments', { method: 'POST', body: { body } });
              msgs.setData((x) => [...x, c]);
            }} />
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 10 }}>Feedback about a specific day appears on that day in your calendar.</p>
    </div>
  );
}
