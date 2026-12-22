import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, CheckCircle2, Camera, AtSign, Lock, User, Briefcase, Eye, EyeOff } from 'lucide-react';
import AuthLayout from './AuthLayout';
import OtpInput from './OtpInput';
import AvatarCropper from '../../components/AvatarCropper';
import { api, uploadFile, tokens } from '../../api/client';
import { useAuth } from '../../state/auth';

function Steps({ step }) {
  return (
    <div className="steps" aria-label={`Step ${step} of 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} style={{ display: 'contents' }}>
          <span className={`s ${step >= n ? 'on' : ''}`}>{step > n ? '✓' : n}</span>
          {n < 3 && <span className={`bar ${step > n ? 'on' : ''}`} />}
        </span>
      ))}
    </div>
  );
}

export default function Signup() {
  const { config } = useAuth();
  const nav = useNavigate();
  const domain = config.allowedDomain || 'isteer.com';
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [signupToken, setSignupToken] = useState('');
  const [form, setForm] = useState({ fullName: '', username: '', designation: '', password: '' });
  const [avatar, setAvatar] = useState(null);
  const [cropSrc, setCropSrc] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const fileRef = useRef();

  useEffect(() => { if (cooldown <= 0) return; const t = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(t); }, [cooldown]);
  const emailOk = new RegExp(`^[^@\\s]+@${domain.replace('.', '\\.')}$`, 'i').test(email.trim());

  const sendCode = async (e) => {
    e?.preventDefault(); setErr('');
    if (!emailOk) { setErr(`Use your @${domain} email address.`); return; }
    setBusy(true);
    try { await api('/auth/signup/start', { method: 'POST', auth: false, body: { email: email.trim() } }); setStep(2); setCooldown(45); setCode(''); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const verify = async (e) => {
    e?.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await api('/auth/signup/verify', { method: 'POST', auth: false, body: { email: email.trim(), code } });
      setSignupToken(r.signupToken);
      setForm((f) => ({ ...f, username: f.username || r.suggestedUsername || '', fullName: f.fullName || r.suggestedName || '' }));
      setStep(3);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  useEffect(() => { if (step === 2 && /^\d{6}$/.test(code) && !busy) verify(); }, [code]);

  const complete = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const data = await api('/auth/signup/complete', { method: 'POST', auth: false, body: { signupToken, ...form, username: form.username.trim().toLowerCase() } });
      // Use the new session only to save the photo, then end it: people sign in themselves after sign-up.
      tokens.set(data.accessToken, data.refreshToken);
      if (avatar) { try { const up = await uploadFile(avatar, 'avatar'); await api('/me/avatar', { method: 'PUT', body: { url: up.url } }); } catch { /* can add later */ } }
      try { await api('/auth/logout', { method: 'POST', body: { refreshToken: data.refreshToken } }); } catch { /* token expires anyway */ }
      tokens.clear();
      nav('/login', { replace: true, state: { login: form.username.trim().toLowerCase() || email.trim(), created: true } });
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  const pwStrong = form.password.length >= 8 && /[A-Za-z]/.test(form.password) && /\d/.test(form.password);

  return (
    <AuthLayout title={step === 3 ? 'Set up your profile' : 'Join iSteer'} subtitle={step === 1 ? 'Only @' + domain + ' addresses can join.' : step === 2 ? 'Check your work inbox for a 6-digit code.' : 'This is how colleagues will see you.'}
      footer={<>Already have an account? <Link to="/login" className="bold">Sign in</Link></>}>
      <Steps step={step} />
      {step === 1 && (
        <form className="col" style={{ gap: 16 }} onSubmit={sendCode}>
          <div className="field"><label htmlFor="email">Work email</label>
            <div className="input-wrap"><Mail size={19} />
              <input id="email" className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`firstname.lastname@${domain}`} required style={{ paddingRight: 44 }} />
              {emailOk && <CheckCircle2 className="trail" size={20} style={{ color: 'var(--success)' }} aria-label="Valid work email" />}
            </div></div>
          {err && <p className="error-text" role="alert">{err}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy || !email}>{busy ? 'Sending code…' : 'Send verification code'}</button>
        </form>
      )}
      {step === 2 && (
        <form className="col" style={{ gap: 14 }} onSubmit={verify}>
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Enter the 6-digit code</span><span className="xs muted">Valid for 10 minutes</span></div>
          <OtpInput value={code} onChange={setCode} />
          <p className="xs muted">Sent to <b style={{ color: 'var(--ink)' }}>{email}</b> · <button type="button" className="bold" style={{ border: 'none', background: 'none', color: cooldown ? 'var(--ink-3)' : 'var(--brand)', padding: 0 }} disabled={cooldown > 0} onClick={sendCode}>{cooldown ? `Resend in 0:${String(cooldown).padStart(2, '0')}` : 'Resend code'}</button></p>
          {err && <p className="error-text" role="alert">{err}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy || !/^\d{6}$/.test(code)}>{busy ? 'Verifying…' : 'Verify & continue'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep(1); setErr(''); }}>Use a different email</button>
        </form>
      )}
      {step === 3 && (
        <form className="col" style={{ gap: 14 }} onSubmit={complete}>
          <div className="col" style={{ alignItems: 'center', gap: 8 }}>
            <button type="button" onClick={() => fileRef.current.click()} aria-label="Add profile picture"
              style={{ width: 96, height: 96, borderRadius: 48, border: '2px dashed var(--brand-100)', background: avatar ? `center/cover url(${URL.createObjectURL(avatar)})` : 'var(--brand-50)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              {!avatar && <Camera size={28} />}
            </button>
            <span className="xs muted">{avatar ? 'Tap to change' : 'Add a profile picture'}</span>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; if (f) setCropSrc(URL.createObjectURL(f)); e.target.value = ''; }} />
          </div>
          <div className="field"><label htmlFor="fn">Full name</label><div className="input-wrap"><User size={19} /><input id="fn" className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required maxLength={80} /></div></div>
          <div className="field"><label htmlFor="un">Username</label><div className="input-wrap"><AtSign size={19} /><input id="un" className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.replace(/[^a-zA-Z0-9._]/g, '') })} required minLength={3} maxLength={30} autoCapitalize="none" /></div><span className="hint">Letters, numbers, dots and underscores.</span></div>
          <div className="field"><label htmlFor="dg">Designation <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label><div className="input-wrap"><Briefcase size={19} /><input id="dg" className="input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} maxLength={80} placeholder="e.g. Software Engineer" /></div></div>
          <div className="field"><label htmlFor="np">Password</label><div className="input-wrap"><Lock size={19} /><input id="np" className="input" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} style={{ paddingRight: 52 }} />
            <button type="button" className="icon-btn trail" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>{showPw ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
            <span className="hint" style={{ color: form.password && !pwStrong ? 'var(--danger)' : undefined }}>At least 8 characters with a letter and a number.</span></div>
          {err && <p className="error-text" role="alert">{err}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy || !pwStrong || form.username.length < 3 || !form.fullName.trim()}>{busy ? 'Creating account…' : 'Create account'}</button>
        </form>
      )}
      {cropSrc && <AvatarCropper src={cropSrc} onCancel={() => setCropSrc(null)} onDone={(f) => { setAvatar(f); setCropSrc(null); }} />}
    </AuthLayout>
  );
}
