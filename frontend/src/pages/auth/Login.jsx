import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { api } from '../../api/client';
import { useAuth } from '../../state/auth';

export default function Login() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const created = !!loc.state?.created;
  const [login, setLogin] = useState(loc.state?.login || '');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { signIn(await api('/auth/login', { method: 'POST', auth: false, body: { login: login.trim(), password } })); nav('/'); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in with your iSteer account."
      footer={<>New here? <Link to="/signup" className="bold">Create your account</Link></>}>
      <form className="col" style={{ gap: 16 }} onSubmit={submit}>
        {created && <p className="success-note" role="status">Your account is ready. Sign in with your new password.</p>}
        <div className="field"><label htmlFor="login">Work email or username</label>
          <div className="input-wrap"><Mail size={19} /><input id="login" className="input" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="name@isteer.com" required /></div></div>
        <div className="field"><label htmlFor="pw">Password</label>
          <div className="input-wrap"><Lock size={19} />
            <input id="pw" className="input" autoFocus={created} type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ paddingRight: 52 }} />
            <button type="button" className="icon-btn trail" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
          </div></div>
        {err && <p className="error-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link to="/forgot" className="small bold" style={{ textAlign: 'center' }}>Forgot password?</Link>
      </form>
    </AuthLayout>
  );
}
