import { useState } from 'react';
import { FileText, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { fileUrl } from '../api/client';
import { prettySize } from '../lib/media';

export function Lightbox({ items, start, onClose }) {
  const [i, setI] = useState(start);
  const it = items[i];
  return (
    <div className="sv" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-label="Media viewer">
      <button className="icon-btn" style={{ position: 'absolute', top: 14, right: 14, zIndex: 3 }} onClick={onClose} aria-label="Close"><X size={24} /></button>
      {i > 0 && <button className="icon-btn" style={{ position: 'absolute', left: 10, zIndex: 3 }} onClick={() => setI(i - 1)} aria-label="Previous"><ChevronLeft size={30} /></button>}
      {i < items.length - 1 && <button className="icon-btn" style={{ position: 'absolute', right: 10, zIndex: 3 }} onClick={() => setI(i + 1)} aria-label="Next"><ChevronRight size={30} /></button>}
      {it.mediaType === 'VIDEO'
        ? <video src={fileUrl(it.url)} controls autoPlay playsInline style={{ maxHeight: '92vh', maxWidth: '96vw' }} />
        : <img src={fileUrl(it.url)} alt="" style={{ maxHeight: '92vh', maxWidth: '96vw', objectFit: 'contain' }} />}
    </div>
  );
}

export default function MediaGrid({ media = [] }) {
  const [open, setOpen] = useState(null);
  const visual = media.filter((m) => m.mediaType !== 'FILE');
  const files = media.filter((m) => m.mediaType === 'FILE');
  const shown = visual.slice(0, 4);
  return (
    <>
      {shown.length > 0 && (
        <div className={`media-grid n${shown.length}`}>
          {shown.map((m, idx) => (
            <div key={m.url} onClick={() => m.mediaType !== 'VIDEO' && setOpen(idx)} style={{ cursor: m.mediaType === 'VIDEO' ? 'default' : 'zoom-in' }}>
              {m.mediaType === 'VIDEO'
                ? <video src={fileUrl(m.url)} controls playsInline preload="metadata" poster={m.posterUrl ? fileUrl(m.posterUrl) : undefined} />
                : <img src={fileUrl(m.url)} alt={m.alt || ''} loading="lazy" />}
              {idx === 3 && visual.length > 4 && <span className="media-more">+{visual.length - 4}</span>}
            </div>
          ))}
        </div>
      )}
      {files.map((f) => (
        <a key={f.url} className="file-tile" href={fileUrl(f.url)} target="_blank" rel="noreferrer" style={{ marginTop: shown.length ? 12 : 0 }}>
          <span className="center" style={{ width: 38, height: 38, borderRadius: 9, background: 'var(--danger-50)', color: 'var(--danger)' }}><FileText size={19} /></span>
          <span className="col grow" style={{ gap: 1 }}><span className="small bold ellipsis">{f.fileName || 'Attachment'}</span><span className="xs muted">{f.size ? prettySize(f.size) : 'File'}</span></span>
        </a>
      ))}
      {open !== null && <Lightbox items={visual} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
