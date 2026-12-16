import { useRef, useState } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import { uploadFile } from '../api/client';
import { compressImage, kindOf } from '../lib/media';
import { useToast } from '../state/toast';

export default function ChatComposer({ placeholder, onSend, onTyping, disabled }) {
  const [text, setText] = useState('');
  const [att, setAtt] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const taRef = useRef();
  const toast = useToast();
  const lastTyping = useRef(0);

  const pick = async (f) => {
    if (!f) return;
    const localPreview = URL.createObjectURL(f);
    setAtt({ uploading: true, preview: localPreview, mediaType: kindOf(f), fileName: f.name });
    try { const up = await uploadFile(await compressImage(f), 'chat'); setAtt({ ...up, preview: localPreview }); }
    catch (e) { toast(e.message); setAtt(null); }
  };
  const send = async () => {
    if (busy || att?.uploading || (!text.trim() && !att)) return;
    setBusy(true);
    try {
      await onSend({ body: text.trim(), media: att ? [{ url: att.url, mediaType: att.mediaType, fileName: att.fileName, size: att.size }] : [] });
      setText(''); setAtt(null); taRef.current?.focus();
      if (taRef.current) taRef.current.style.height = '';
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="col" style={{ gap: 0, position: 'sticky', bottom: 0, zIndex: 15 }}>
      {att && (
        <div className="row" style={{ background: '#fff', borderTop: '1px solid var(--line)', padding: '8px 12px' }}>
          {att.mediaType === 'IMAGE' && <img src={att.preview} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8 }} />}
          {att.mediaType === 'VIDEO' && <video src={att.preview} muted style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8 }} />}
          <span className="small grow ellipsis">{att.uploading ? 'Uploading…' : att.fileName}</span>
          <button className="icon-btn" onClick={() => setAtt(null)} aria-label="Remove attachment"><X size={18} /></button>
        </div>
      )}
      <div className="composer" style={{ position: 'static' }}>
        <button className="icon-btn" aria-label="Attach photo, video or file" onClick={() => fileRef.current.click()} disabled={disabled}><Paperclip size={21} /></button>
        <input ref={fileRef} type="file" hidden accept="image/*,video/*,.pdf,.doc,.docx,.xlsx,.pptx" onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
        <label htmlFor="chatbox" className="sr-only">{placeholder}</label>
        <textarea id="chatbox" ref={taRef} rows={1} value={text} placeholder={placeholder} disabled={disabled}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px';
            if (onTyping && Date.now() - lastTyping.current > 2500) { lastTyping.current = Date.now(); onTyping(); }
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 960px)').matches) { e.preventDefault(); send(); } }} />
        <button className="send-btn" aria-label="Send" onClick={send} disabled={busy || att?.uploading || (!text.trim() && !att)}><Send size={19} /></button>
      </div>
    </div>
  );
}
