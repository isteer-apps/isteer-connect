import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Image as ImageIcon, Type, Send } from 'lucide-react';
import { api, uploadFile } from '../api/client';
import { compressImage, kindOf } from '../lib/media';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

const BGS = ['#077BB1', '#125C7E', '#F6853C', '#157A43', '#A3245F', '#5A2FB0', '#0F2533'];

export default function StoryCreate() {
  const nav = useNavigate();
  const toast = useToast();
  const { config } = useAuth();
  const [mode, setMode] = useState('pick');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [text, setText] = useState('');
  const [bg, setBg] = useState(BGS[0]);
  const [communities, setCommunities] = useState([]);
  const [communityId, setCommunityId] = useState('');
  const [progress, setProgress] = useState(null);
  const fileRef = useRef();

  useEffect(() => { api('/communities?mine=true').then((l) => setCommunities(l.filter((c) => c.myStatus === 'APPROVED' && c.type !== 'GLOBAL'))).catch(() => {}); }, []);
  const choose = (f) => {
    if (!f) return;
    if (f.type.startsWith('video/') && f.size > (config.maxVideoMb || 100) * 1048576) { toast(`Videos can be up to ${config.maxVideoMb || 100} MB`); return; }
    setFile(f); setPreview(URL.createObjectURL(f)); setMode('media');
  };
  const share = async () => {
    try {
      setProgress(0);
      let mediaUrl = null; let mediaType = 'TEXT';
      if (mode === 'media') {
        const up = await uploadFile(await compressImage(file, 1920), 'story', setProgress);
        mediaUrl = up.url; mediaType = kindOf(file);
      }
      await api('/stories', { method: 'POST', body: { mediaUrl, mediaType, text: text.trim() || null, bgColor: mode === 'text' ? bg : null, communityId: communityId || null } });
      toast('Added to your story'); nav('/stories', { replace: true });
    } catch (e) { toast(e.message); setProgress(null); }
  };
  const canShare = mode === 'media' ? !!file : mode === 'text' && text.trim().length > 0;

  return (
    <div className="sv">
      <div className="sv-frame" style={{ background: mode === 'text' ? bg : '#0B1622' }}>
        <div className="sv-top" style={{ background: 'none' }}>
          <div className="row"><button className="icon-btn" onClick={() => nav(-1)} aria-label="Close"><X size={24} /></button><span className="spacer" />
            {mode !== 'pick' && <button className="icon-btn" onClick={() => { setMode('pick'); setFile(null); setPreview(null); }} aria-label="Start over" style={{ width: 'auto', padding: '0 12px', fontSize: 14, fontWeight: 600 }}>Start over</button>}</div>
        </div>
        <div className="sv-media" style={{ top: 70, bottom: 150 }}>
          {mode === 'pick' && (
            <div className="col" style={{ gap: 14, width: '80%' }}>
              <button className="btn btn-lg" style={{ background: '#fff', color: 'var(--ink)' }} onClick={() => fileRef.current.click()}><ImageIcon size={20} />Photo or video</button>
              <button className="btn btn-lg" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }} onClick={() => setMode('text')}><Type size={20} />Text</button>
              <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => choose(e.target.files[0])} />
            </div>
          )}
          {mode === 'media' && file && (file.type.startsWith('video/') ? <video src={preview} autoPlay loop muted playsInline /> : <img src={preview} alt="" />)}
          {mode === 'text' && (
            <textarea aria-label="Story text" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Type something…"
              className="sv-text" style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', color: '#fff', display: 'flex', alignItems: 'center' }} />
          )}
        </div>
        {mode !== 'pick' && (
          <div className="sv-bottom" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            {mode === 'text' && <div className="row" style={{ gap: 8, justifyContent: 'center' }}>{BGS.map((c) => <button key={c} aria-label={`Background ${c}`} onClick={() => setBg(c)} style={{ width: 30, height: 30, borderRadius: 15, background: c, border: bg === c ? '3px solid #fff' : '2px solid rgba(255,255,255,.5)' }} />)}</div>}
            {mode === 'media' && (
              <div className="sv-caption-box">
                <textarea value={text} rows={1} maxLength={200} placeholder="Add a caption…" aria-label="Caption"
                  onChange={(e) => { setText(e.target.value); const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 132) + 'px'; }} />
                {text.length > 150 && <span className="xs" style={{ opacity: .8, alignSelf: 'flex-end' }}>{200 - text.length}</span>}
              </div>
            )}
            <div className="row">
              <label className="sr-only" htmlFor="sc">Share to</label>
              <select id="sc" value={communityId} onChange={(e) => setCommunityId(e.target.value)} className="input" style={{ height: 46, background: 'rgba(0,0,0,.35)', color: '#fff', borderColor: 'rgba(255,255,255,.4)', borderRadius: 23 }}>
                <option value="">Your story</option>
                {communities.map((c) => <option key={c.id} value={c.id}>{c.name} story</option>)}
              </select>
              <button className="btn" style={{ background: '#fff', color: 'var(--ink)', height: 46, borderRadius: 23, flexShrink: 0 }} disabled={!canShare || progress !== null} onClick={share}>
                {progress !== null ? `${Math.round(progress * 100)}%` : <><Send size={17} />Share</>}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
