import { useEffect, useState } from 'react';
import { Bell, BellOff, ExternalLink, LogOut, Share, Smartphone } from 'lucide-react';
import { api, VERSION } from '@shared/api';
import { useAuth } from '@shared/auth';
import { disablePush, enablePush, isIOS, isStandalone, pushEnabled, pushSupported } from '@shared/push';
import { Avatar, Confirm, fmtDayLong, pct, useLoad, useToast } from '@shared/ui';

export default function Profile() {
  const auth = useAuth();
  const toast = useToast();
  const me = useLoad(() => api('/pulse/me'), []);
  const [push, setPush] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  useEffect(() => { pushEnabled().then(setPush).catch(() => setPush(false)); }, []);
  const d = me.data;

  const togglePush = async () => {
    setBusy(true);
    try {
      if (push) { await disablePush(); setPush(false); toast('Notifications turned off'); }
      else { await enablePush(); setPush(true); toast('Notifications are on'); }
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card pad" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Avatar person={auth.user} size={60} />
        <div className="grow" style={{ minWidth: 0 }}>
          <h2 className="ellipsis">{auth.user.name}</h2>
          <p className="muted small ellipsis">{auth.user.email}</p>
          {d?.groups?.length > 0 && <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>{d.groups.map((g) => <span key={g.id} className="chip" style={{ background: g.color + '1A', color: g.color }}>{g.name}</span>)}</div>}
        </div>
      </div>

      {d && (
        <div className="stats3" style={{ marginBottom: 0 }}>
          <div className="stat"><div className="v">{d.last30.streak}</div><div className="l">day streak</div></div>
          <div className="stat"><div className="v">{pct(d.last30.rate)}</div><div className="l">last 30 days</div></div>
          <div className="stat"><div className="v">{d.last30.submitted}</div><div className="l">updates (30 days)</div></div>
        </div>
      )}
      {d?.start && <p className="tiny muted">Reporting since {fmtDayLong(d.start)}.</p>}

      <div className="card">
        <div className="list">
          <div className="list-item" style={{ alignItems: 'center' }}>
            <span className="n-ic">{push ? <Bell size={18} /> : <BellOff size={18} />}</span>
            <span className="grow"><span className="bold" style={{ display: 'block' }}>Notifications</span>
              <span className="small muted">Feedback from admins and a 6 PM reminder if you haven&apos;t submitted.</span></span>
            <button className={'btn sm ' + (push ? 'outline' : '')} disabled={busy || push === null} onClick={togglePush}>{busy ? <span className="spinner" /> : push ? 'Turn off' : 'Turn on'}</button>
          </div>
          {!isStandalone() && (
            <div className="list-item" style={{ alignItems: 'center' }}>
              <span className="n-ic"><Smartphone size={18} /></span>
              <span className="grow"><span className="bold" style={{ display: 'block' }}>Install the app</span>
                <span className="small muted">{isIOS()
                  ? <>In Safari tap <Share size={13} style={{ verticalAlign: -2 }} /> Share → <b>Add to Home Screen</b>. Needed for notifications on iPhone.</>
                  : pushSupported() ? <>In Chrome open the ⋮ menu → <b>Install app</b> (or Add to Home screen).</> : 'Open this page in Chrome or Safari to install it.'}</span></span>
            </div>
          )}
          {d?.adminUrl && (
            <a className="list-item" href={d.adminUrl} target="_blank" rel="noreferrer" style={{ alignItems: 'center' }}>
              <span className="n-ic"><ExternalLink size={18} /></span>
              <span className="grow"><span className="bold" style={{ display: 'block' }}>Open the admin dashboard</span><span className="small muted">You are a Pulse admin.</span></span>
            </a>
          )}
          <button className="list-item" style={{ border: 0, background: 'none', width: '100%', textAlign: 'left', alignItems: 'center', color: 'var(--danger)' }} onClick={() => setConfirmOut(true)}>
            <span className="n-ic" style={{ background: 'var(--danger-50)', color: 'var(--danger)' }}><LogOut size={18} /></span>
            <span className="bold">Sign out</span>
          </button>
        </div>
      </div>

      <div className="credit">
        iSteer Pulse · version {VERSION}<br />
        Built with <span className="heart">❤️</span> by Murari
      </div>
      {confirmOut && <Confirm title="Sign out?" text="You'll need a new email code to sign in again." confirmText="Sign out" danger onConfirm={auth.logout} onClose={() => setConfirmOut(false)} />}
    </div>
  );
}
