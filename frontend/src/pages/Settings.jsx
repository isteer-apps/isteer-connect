import { useEffect, useRef, useState } from 'react';
import { Camera, LogOut, Bell, Lock } from 'lucide-react';
import TopBar from '../components/TopBar';
import ContactAdmin from '../components/ContactAdmin';
import Avatar from '../components/Avatar';
import AvatarCropper from '../components/AvatarCropper';
import { api, uploadFile } from '../api/client';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';
import { enablePush, disablePush, currentSubscription, pushSupported, isIOS, isStandalone } from '../lib/push';

export default function Settings() {
  const { user, setUser, signOut, config } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ fullName: user.fullName || '', designation: user.designation || '', team: user.team || '', bio: user.bio || '', birthday: user.birthday || '' });
  const [crop, setCrop] = useState(null);
  const [push, setPush] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  useEffect(() => { currentSubscription().then((s) => setPush(!!s)).catch(() => {}); }, []);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { setUser(await api('/me', { method: 'PATCH', body: { ...f, birthday: f.birthday || null } })); toast('Profile saved'); } catch (ex) { toast(ex.message); } finally { setBusy(false); }
  };
  const setAvatar = async (file) => {
    setCrop(null);
    try { const up = await uploadFile(file, 'avatar'); setUser(await api('/me/avatar', { method: 'PUT', body: { url: up.url } })); toast('Photo updated'); } catch (ex) { toast(ex.message); }
  };
  const togglePush = async () => {
    try { if (push) { await disablePush(); setPush(false); toast('Notifications off on this device'); } else { await enablePush(config.vapidPublicKey); setPush(true); toast('Notifications on'); } }
    catch (ex) { toast(ex.message); }
  };
  const changePw = async (e) => {
    e.preventDefault();
    try { await api('/me/password', { method: 'POST', body: { currentPassword: pw.current, newPassword: pw.next } }); setPw({ current: '', next: '' }); toast('Password changed'); } catch (ex) { toast(ex.message); }
  };

  return (
    <>
      <TopBar title="Settings" back />
      <div className="page">
        <h1 className="desktop-only">Settings</h1>
        <form className="card card-pad col" style={{ gap: 14 }} onSubmit={save}>
          <div className="row" style={{ gap: 14 }}>
            <Avatar user={user} size={72} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current.click()}><Camera size={16} />Change photo</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const x = e.target.files[0]; if (x) setCrop(URL.createObjectURL(x)); e.target.value = ''; }} />
          </div>
          <div className="field"><label htmlFor="sn">Full name</label><input id="sn" className="input" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} required /></div>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <div className="field grow" style={{ minWidth: 200 }}><label htmlFor="sd">Designation</label><input id="sd" className="input" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} /></div>
            <div className="field grow" style={{ minWidth: 200 }}><label htmlFor="st">Team</label><input id="st" className="input" value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })} placeholder="e.g. Integrations" /></div>
          </div>
          <div className="field"><label htmlFor="sb">Bio</label><textarea id="sb" className="textarea" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={300} /></div>
          <div className="field"><label htmlFor="bd">Birthday</label><input id="bd" type="date" className="input" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} /><span className="hint">Only the day and month are shown, for birthday wishes.</span></div>
          <button className="btn btn-primary" disabled={busy}>Save profile</button>
        </form>

        <div className="card card-pad col">
          <div className="row"><Bell size={20} style={{ color: 'var(--brand)' }} /><span className="grow"><b className="small">Notifications on this device</b>
            <p className="xs muted">{!pushSupported() ? (isIOS() && !isStandalone() ? 'Add iSteer to your Home Screen first (Share → Add to Home Screen).' : 'Not supported in this browser.') : 'Announcements, replies, mentions and approvals.'}</p></span>
            <button role="switch" aria-checked={push} aria-label="Notifications" className="switch" disabled={!pushSupported() || !config.vapidPublicKey} onClick={togglePush} /></div>
        </div>

        <form className="card card-pad col" onSubmit={changePw}>
          <div className="row"><Lock size={18} style={{ color: 'var(--brand)' }} /><h2>Change password</h2></div>
          <input className="input" type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <input className="input" type="password" aria-label="New password" placeholder="New password (8+ characters)" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <button className="btn btn-secondary" disabled={!pw.current || pw.next.length < 8}>Update password</button>
        </form>

        <ContactAdmin />
        <button className="btn btn-secondary" style={{ color: 'var(--danger)' }} onClick={signOut}><LogOut size={18} />Sign out</button>
      </div>
      {crop && <AvatarCropper src={crop} onCancel={() => setCrop(null)} onDone={setAvatar} />}
    </>
  );
}
