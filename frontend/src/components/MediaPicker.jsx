import { useRef } from 'react';
import { ImagePlus, Video, Paperclip, X } from 'lucide-react';
import { uploadFile } from '../api/client';
import { compressImage, kindOf, prettySize } from '../lib/media';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

/** Controlled list of uploaded attachments: [{localId, url, mediaType, fileName, size, progress, preview}] */
export default function MediaPicker({ items, setItems, max = 10, allowFiles = true, compact = false }) {
  const imgRef = useRef(); const vidRef = useRef(); const fileRef = useRef();
  const { config } = useAuth();
  const toast = useToast();
  const maxVideo = (config.maxVideoMb || 100) * 1024 * 1024;

  const add = async (fileList) => {
    const files = [...fileList].slice(0, Math.max(0, max - items.length));
    for (const raw of files) {
      if (raw.type.startsWith('video/') && raw.size > maxVideo) { toast(`Videos can be up to ${config.maxVideoMb || 100} MB`); continue; }
      const localId = Math.random().toString(36).slice(2);
      const preview = raw.type.startsWith('image/') || raw.type.startsWith('video/') ? URL.createObjectURL(raw) : null;
      setItems((x) => [...x, { localId, mediaType: kindOf(raw), fileName: raw.name, size: raw.size, progress: 0, preview }]);
      try {
        const file = await compressImage(raw);
        const res = await uploadFile(file, 'post', (p) => setItems((x) => x.map((i) => i.localId === localId ? { ...i, progress: p } : i)));
        setItems((x) => x.map((i) => i.localId === localId ? { ...i, ...res, progress: 1 } : i));
      } catch (e) {
        toast(e.message || 'Upload failed');
        setItems((x) => x.filter((i) => i.localId !== localId));
      }
    }
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      {items.length > 0 && (
        <div className="hscroll" style={{ gap: 8 }}>
          {items.map((it) => (
            <div key={it.localId} style={{ position: 'relative', width: 92, height: 92, borderRadius: 12, overflow: 'hidden', background: 'var(--bg)', border: '1px solid var(--line)' }}>
              {it.mediaType === 'IMAGE' && <img src={it.preview || it.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              {it.mediaType === 'VIDEO' && <video src={it.preview || it.url} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              {it.mediaType === 'FILE' && <div className="col center" style={{ height: '100%', padding: 6, gap: 4 }}><Paperclip size={18} /><span className="xs ellipsis" style={{ maxWidth: 80 }}>{it.fileName}</span><span className="xs muted">{prettySize(it.size)}</span></div>}
              {it.progress < 1 && <div style={{ position: 'absolute', left: 6, right: 6, bottom: 6, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.7)' }}><div style={{ width: `${Math.round(it.progress * 100)}%`, height: '100%', background: 'var(--brand)', borderRadius: 2 }} /></div>}
              {it.mediaType === 'VIDEO' && <span className="badge" style={{ position: 'absolute', left: 6, top: 6, background: 'rgba(0,0,0,.6)', color: '#fff' }}>Video</span>}
              <button type="button" aria-label="Remove" onClick={() => setItems((x) => x.filter((i) => i.localId !== it.localId))}
                style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, border: 'none', background: 'rgba(15,37,51,.7)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={15} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className={`btn btn-soft ${compact ? 'btn-sm' : 'btn-sm'}`} onClick={() => imgRef.current.click()}><ImagePlus size={17} />Photos</button>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => vidRef.current.click()}><Video size={17} />Video</button>
        {allowFiles && <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current.click()}><Paperclip size={16} />File</button>}
      </div>
      <input ref={imgRef} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <input ref={vidRef} type="file" accept="video/*" hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
