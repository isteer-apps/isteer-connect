import { useRef, useState } from 'react';
import { Paperclip, Send, X, FileText } from 'lucide-react';
import { uploadFile } from '../api/client';
import { compressImage, kindOf, prettySize } from '../lib/media';
import { useToast } from '../state/toast';

const MAX_FILES = 10;
const ACCEPT = 'image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rtf,.odt,.ods,.odp,.md';
let seq = 0;

export default function ChatComposer({ placeholder, onSend, onTyping, disabled }) {
  const [text, setText] = useState('');
  const [atts, setAtts] = useState([]); // [{ key, uploading, preview, mediaType, fileName, url, size }]
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const taRef = useRef();
  const toast = useToast();
  const lastTyping = useRef(0);

  const patch = (key, v) => setAtts((list) => list.map((a) => (a.key === key ? { ...a, ...v } : a)));
  const pick = (files) => {
    const room = MAX_FILES - atts.length;
    const chosen = Array.from(files || []).slice(0, Math.max(0, room));
    if (files?.length > room) toast(`You can send up to ${MAX_FILES} files at once.`);
    chosen.forEach(async (f) => {
      const key = ++seq;
      const mediaType = kindOf(f);
      const preview = mediaType === 'FILE' ? null : URL.createObjectURL(f);
      setAtts((list) => [...list, { key, uploading: true, preview, mediaType, fileName: f.name, size: f.size }]);
      try { const up = await uploadFile(await compressImage(f), 'chat'); patch(key, { ...up, uploading: false }); }
      catch (e) { toast(`${f.name}: ${e.message}`); setAtts((list) => list.filter((a) => a.key !== key)); }
    });
  };
  const uploading = atts.some((a) => a.uploading);
  const send = async () => {
    if (busy || uploading || (!text.trim() && !atts.length)) return;
    setBusy(true);
    try {
      await onSend({ body: text.trim(), media: atts.map((a) => ({ url: a.url, mediaType: a.mediaType, fileName: a.fileName, size: a.size })) });
      atts.forEach((a) => a.preview && URL.revokeObjectURL(a.preview));
      setText(''); setAtts([]); taRef.current?.focus();
      if (taRef.current) taRef.current.style.height = '';
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="col" style={{ gap: 0, position: 'sticky', bottom: 0, zIndex: 15 }}>
      {atts.length > 0 && (
        <div className="att-strip" aria-label="Attachments">
          {atts.map((a) => (
            <div key={a.key} className="att" title={a.fileName}>
              {a.mediaType === 'IMAGE' && <img src={a.preview} alt="" />}
              {a.mediaType === 'VIDEO' && <video src={a.preview} muted />}
              {a.mediaType === 'FILE' && <span className="att-file"><FileText size={20} /><span className="xs ellipsis">{a.fileName}</span><span className="xs muted">{a.size ? prettySize(a.size) : ''}</span></span>}
              {a.uploading && <span className="att-busy"><span className="spinner" /></span>}
              <button className="att-x" onClick={() => setAtts((list) => list.filter((x) => x.key !== a.key))} aria-label={`Remove ${a.fileName}`}><X size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="composer" style={{ position: 'static' }}>
        <button className="icon-btn" aria-label="Attach photos, videos or files" onClick={() => fileRef.current.click()} disabled={disabled || atts.length >= MAX_FILES}><Paperclip size={21} /></button>
        <input ref={fileRef} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
        <label htmlFor="chatbox" className="sr-only">{placeholder}</label>
        <textarea id="chatbox" ref={taRef} rows={1} value={text} placeholder={placeholder} disabled={disabled}
          onPaste={(e) => { const fs = Array.from(e.clipboardData?.files || []); if (fs.length) { e.preventDefault(); pick(fs); } }}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px';
            if (onTyping && Date.now() - lastTyping.current > 2500) { lastTyping.current = Date.now(); onTyping(); }
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 960px)').matches) { e.preventDefault(); send(); } }} />
        <button className="send-btn" aria-label="Send" onClick={send} disabled={busy || uploading || (!text.trim() && !atts.length)}><Send size={19} /></button>
      </div>
    </div>
  );
}
