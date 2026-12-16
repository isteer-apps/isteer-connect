import { Link } from 'react-router-dom';
import Avatar, { colorFor } from './Avatar';
import { fileUrl } from '../api/client';
import { clock, dayLabel } from '../lib/time';
import { useAuth } from '../state/auth';
import { FileText } from 'lucide-react';

export default function MessageList({ items, showNames = true }) {
  const { user } = useAuth();
  let lastDay = null;
  return (
    <div className="chat">
      {items.map((m, i) => {
        const me = m.author?.id === user.id;
        const day = dayLabel(m.createdAt);
        const sep = day !== lastDay; lastDay = day;
        const prev = items[i - 1];
        const grouped = prev && prev.author?.id === m.author?.id && !sep && new Date(m.createdAt) - new Date(prev.createdAt) < 5 * 60000;
        return (
          <div key={m.id} style={{ display: 'contents' }}>
            {sep && <span className="day-sep">{day}</span>}
            <div className={`bubble-row ${me ? 'me' : ''}`} style={{ marginTop: grouped ? -6 : 0 }}>
              {!me && (grouped ? <span style={{ width: 32 }} /> : <Link to={`/u/${m.author.username}`}><Avatar user={m.author} size={32} stone={false} /></Link>)}
              <div className="bubble">
                {!me && showNames && !grouped && <span className="who" style={{ color: colorFor(m.author.username) }}>{m.author.fullName}</span>}
                {m.media?.map((md) => md.mediaType === 'IMAGE' ? <a key={md.url} href={fileUrl(md.url)} target="_blank" rel="noreferrer"><img src={fileUrl(md.url)} alt="" /></a>
                  : md.mediaType === 'VIDEO' ? <video key={md.url} src={fileUrl(md.url)} controls playsInline preload="metadata" />
                  : <a key={md.url} href={fileUrl(md.url)} target="_blank" rel="noreferrer" className="row small" style={{ color: 'inherit' }}><FileText size={16} />{md.fileName || 'File'}</a>)}
                {m.body && <span style={{ fontSize: 15 }}>{m.body}</span>}
                <span className="meta">{clock(m.createdAt)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
