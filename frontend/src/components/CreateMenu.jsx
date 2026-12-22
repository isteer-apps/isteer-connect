import { useNavigate } from 'react-router-dom';
import { FileText, CircleDashed, Users, Megaphone, Sparkles } from 'lucide-react';
import Sheet from './Sheet';
import { useAuth } from '../state/auth';

export default function CreateMenu({ onClose, onGenie }) {
  const nav = useNavigate();
  const { isAdmin } = useAuth();
  const go = (to) => { onClose(); nav(to); };
  const items = [
    ...(onGenie ? [{ icon: Sparkles, title: 'Ask Genie', text: 'Say it — Genie drafts the meeting or message', action: onGenie }] : []),
    { icon: FileText, title: 'Post in a community', text: 'Notice, poster, circular, photos or video', to: '/compose' },
    { icon: CircleDashed, title: 'Add to your story', text: 'Photo, video or text for 24 hours', to: '/stories/new' },
    { icon: Users, title: 'Create a community', text: 'Goes live after admin approval', to: '/communities/new' },
    ...(isAdmin ? [{ icon: Megaphone, title: 'Post to iSteer Global', text: 'Reaches everyone, can be scheduled', to: '/compose?c=global' }] : [])
  ];
  return (
    <Sheet title="Create" onClose={onClose}>
      <div className="col" style={{ gap: 6 }}>
        {items.map((it) => (
          <button key={it.title} className="btn btn-ghost" style={{ height: 'auto', padding: 12, justifyContent: 'flex-start', gap: 14, textAlign: 'left' }} onClick={() => (it.action ? it.action() : go(it.to))}>
            <span className="center" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--brand-50)', color: 'var(--brand)' }}><it.icon size={22} /></span>
            <span className="col" style={{ gap: 2 }}><span className="bold">{it.title}</span><span className="small muted" style={{ fontWeight: 400 }}>{it.text}</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
