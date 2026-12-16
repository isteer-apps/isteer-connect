import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import AuthLayout from './AuthLayout';
import OtpInput from './OtpInput';
import { api } from '../../api/client';
import { useToast } from '../../state/toast';

export default function Forgot() {
  const nav = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <AuthLayout title="Reset your password" subtitle={step === 1 ? "We'll email you a 6-digit code." : 'Enter the code and choose a new password.'}
      footer={<Link to="/login" className="bold">Back to sign in</Link>}>
      {step === 1 ? (
        <form className="col" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/auth/password/forgot', { method: 'POST', auth: false, body: { email: email.trim() } }); setStep(2); }); }}>
          <div className="field"><label htmlFor="fe">Work email</label><div className="input-wrap"><Mail size={19} /><input id="fe" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div></div>
          {err && <p className="error-text">{err}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy}>Send code</button>
        </form>
      ) : (
        <form className="col" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/auth/password/reset', { method: 'POST', auth: false, body: { email: email.trim(), code, newPassword: pw } }); toast('Password changed. Please sign in.'); nav('/login'); }); }}>
          <span className="label">6-digit code</span>
          <OtpInput value={code} onChange={setCode} />
          <div className="field"><label htmlFor="rp">New password</label><div className="input-wrap"><Lock size={19} /><input id="rp" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></div></div>
          {err && <p className="error-text">{err}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy || code.length !== 6 || pw.length < 8}>Change password</button>
        </form>
      )}
    </AuthLayout>
  );
}
