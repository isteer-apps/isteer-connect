import { useEffect, useState } from 'react';
import { BellRing, Share, X } from 'lucide-react';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';
import { enablePush, currentSubscription, isIOS, isStandalone, pushSupported } from '../lib/push';

const DISMISS = 'isteer.banner.dismissed';

// Asks once for notifications. On iPhone it first explains Add to Home Screen,
// because iOS only allows web push for installed apps.
export default function InstallBanner() {
  const { config } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState(null);

  useEffect(() => {
    (async () => {
      if (localStorage.getItem(DISMISS) === new Date().toLocaleDateString('en-CA')) return;
      if (isIOS() && !isStandalone()) { setMode('ios-install'); return; }
      if (!pushSupported() || !config.vapidPublicKey) return;
      if (Notification.permission === 'denied') return;
      const sub = await currentSubscription().catch(() => null);
      if (!sub) setMode('push');
    })();
  }, [config.vapidPublicKey]);

  if (!mode) return null;
  const dismiss = () => { localStorage.setItem(DISMISS, new Date().toLocaleDateString('en-CA')); setMode(null); };
  const turnOn = async () => {
    try { await enablePush(config.vapidPublicKey); toast('Notifications are on'); setMode(null); }
    catch (e) { toast(e.message); }
  };

  return (
    <div style={{ padding: '12px 16px 0', maxWidth: 712, margin: '0 auto', width: '100%' }}>
      <div className="banner">
        <span className="center" style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--brand)', color: '#fff', flexShrink: 0 }}>
          {mode === 'push' ? <BellRing size={19} /> : <Share size={18} />}
        </span>
        <div className="grow col" style={{ gap: 4 }}>
          {mode === 'push' ? (
            <><b className="small">Get notified</b><p>Announcements, replies and mentions, even when the app is closed.</p>
              <div><button className="btn btn-primary btn-sm" onClick={turnOn}>Turn on notifications</button></div></>
          ) : (
            <><b className="small">Install iSteer on your iPhone</b><p>Tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>. Open it from there to get notifications.</p></>
          )}
        </div>
        <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Dismiss" onClick={dismiss}><X size={18} /></button>
      </div>
    </div>
  );
}
