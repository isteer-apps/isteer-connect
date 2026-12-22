import { Mark, Wordmark } from '../../components/Logo';
import AuthArt from '../../components/AuthArt';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <AuthArt />
      <div className="auth-panel">
        <div className="col" style={{ alignItems: 'center', gap: 18, textAlign: 'center' }}>
          <span className="row" style={{ gap: 10 }}><Mark style={{ height: 44, width: 'auto' }} /><Wordmark style={{ height: 38, width: 'auto' }} /></span>
          <div className="col" style={{ gap: 6 }}>
            <h1 style={{ fontSize: 26 }}>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
        </div>
        <div className="auth-card">{children}</div>
        {footer && <p className="small muted" style={{ textAlign: 'center' }}>{footer}</p>}
      </div>
    </div>
  );
}
