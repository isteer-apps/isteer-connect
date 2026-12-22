import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LifeBuoy } from 'lucide-react';
import Sheet from './Sheet';
import Avatar from './Avatar';
import { Empty, Loading } from './Bits';
import { api } from '../api/client';
import { useAuth } from '../state/auth';

/** "Contact admin" button: pick an iSteer admin and open a direct message with them. */
export default function ContactAdmin({ className = 'btn btn-secondary', label = 'Contact admin' }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const { user } = useAuth();
  const nav = useNavigate();
  const show = async () => {
    setOpen(true); setErr('');
    if (list) return;
    try { setList((await api('/users/admins')).filter((a) => a.id !== user.id)); } catch (e) { setErr(e.message); }
  };
  const go = (a) => {
    setOpen(false);
    if (list.length && a) nav(`/dm/${a.username}`);
  };
  return (
    <>
      <button className={className} onClick={show}><LifeBuoy size={18} />{label}</button>
      {open && (
        <Sheet title="Contact an admin" onClose={() => setOpen(false)}>
          <p className="small muted">Need help with your account, a community or something else? Send a message to an iSteer admin.</p>
          {!list && !err && <Loading />}
          {err && <p className="error-text" role="alert">{err}</p>}
          {list?.length === 0 && <Empty icon={LifeBuoy} text="You're the only admin right now." />}
          <div className="col" style={{ gap: 4 }}>
            {list?.map((a) => (
              <button key={a.id} className="btn btn-ghost sheet-item" style={{ height: 60 }} onClick={() => go(a)}>
                <Avatar user={a} size={40} />
                <span className="col grow" style={{ gap: 0, textAlign: 'left', minWidth: 0 }}>
                  <span className="small bold ellipsis">{a.fullName}</span>
                  <span className="xs muted ellipsis" style={{ fontWeight: 400 }}>{a.designation || '@' + a.username}</span>
                </span>
                <span className="xs bold" style={{ color: 'var(--brand)' }}>Message</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
