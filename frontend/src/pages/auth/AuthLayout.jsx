import { Mark, Wordmark } from '../../components/Logo';
import { BRAND } from '../../config/brand';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <div className="auth-art">
        <div className="row" style={{ gap: 12 }}>
          <span className="center" style={{ width: 56, height: 56, background: '#fff', borderRadius: 16 }}><Mark style={{ width: 36 }} /></span>
        </div>
        <div className="col" style={{ gap: 14, maxWidth: 520 }}>
          <h1 style={{ fontSize: 44, lineHeight: 1.08, color: '#fff' }}>Our people, communities and moments. In one place.</h1>
          <p style={{ fontSize: 17, color: '#D7ECF7' }}>Share notices and posters, chat in communities, post stories and celebrate every milestone at iSteer.</p>
        </div>
        <p className="small" style={{ color: '#CFE7F3', letterSpacing: '.12em' }}>{BRAND.tagline.toUpperCase()}</p>
      </div>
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
