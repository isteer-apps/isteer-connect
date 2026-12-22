import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Mic, MicOff, CalendarClock, MessageSquare, ArrowLeft, Send, MapPin } from 'lucide-react';
import Sheet from './Sheet';
import { api } from '../api/client';
import { useToast } from '../state/toast';

const EXAMPLES = [
  'Schedule a meeting at 3:30 today in SOIE',
  'Team sync on Dec 24th 10:30 am about the release plan',
  'Tell the design team that lunch is at 1 pm',
];

const SpeechRec = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

const pad = (n) => String(n).padStart(2, '0');
const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const whenText = (v) => (v ? new Date(v).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

/**
 * Genie: say or type what you need ("meeting at 3:30 today in SOIE"). Genie drafts it,
 * you check and edit it, and only your "Send" posts it (members are notified as usual).
 * Speech uses the browser's own free speech-to-text; nothing else is sent anywhere.
 */
export default function Genie({ onClose }) {
  const nav = useNavigate();
  const toast = useToast();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState(null); // editable draft
  const [communities, setCommunities] = useState([]);
  const rec = useRef(null);

  useEffect(() => () => rec.current?.abort?.(), []);

  const listen = () => {
    if (!SpeechRec) { toast('Voice input works in Chrome and Edge. You can type instead.'); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SpeechRec();
    r.lang = 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      setText((finalText + interim).trim());
    };
    r.onerror = (e) => { setListening(false); if (e.error === 'not-allowed') toast('Allow microphone access to talk to Genie.'); else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Could not hear that. Try again or type it.'); };
    r.onend = () => { setListening(false); if (finalText.trim()) understand(finalText.trim()); };
    rec.current = r; setErr(''); setListening(true);
    try { r.start(); } catch { setListening(false); }
  };

  const understand = async (input = text) => {
    const t = input.trim();
    if (!t || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await api('/genie/understand', { method: 'POST', body: { text: t } });
      setCommunities(r.communities);
      const d = r.draft;
      setDraft({
        intent: d.intent,
        // Never guess iSteer Global: posting there reaches everyone, so it must be picked on purpose.
        communityId: d.community?.id || (() => { const normal = r.communities.filter((c) => c.slug !== 'global'); return normal.length === 1 ? normal[0].id : ''; })(),
        at: toLocalInput(d.eventAt),
        place: d.place || '',
        title: d.title || '',
        body: d.body || '',
        missing: d.missing || [],
        others: d.otherMatches || [],
      });
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const target = communities.find((c) => String(c.id) === String(draft?.communityId));
  const isGlobal = target?.slug === 'global';
  const atOk = draft?.intent !== 'EVENT' || (draft.at && new Date(draft.at) > new Date());
  const ready = draft && target && draft.body.trim() && atOk;

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      if (draft.intent === 'EVENT') {
        await api(`/communities/${target.id}/posts`, {
          method: 'POST',
          body: isGlobal
            ? { kind: 'ANNOUNCEMENT', title: draft.title.trim() || 'Meeting', body: draft.body.trim(), media: [] }
            : { kind: 'EVENT', title: draft.title.trim() || 'Meeting', body: draft.body.trim(), media: [], eventAt: new Date(draft.at).toISOString(), eventPlace: draft.place.trim() || null },
        });
        toast(`Meeting posted in ${target.name}. Members are notified.`);
        onClose(); nav(`/c/${target.slug}`);
      } else {
        await api(`/communities/${target.id}/messages`, { method: 'POST', body: { body: draft.body.trim(), media: [] } });
        toast(`Message sent to ${target.name}`);
        onClose(); nav(`/c/${target.slug}/messages`);
      }
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  };

  return (
    <Sheet title={draft ? 'Check and send' : 'Genie'} onClose={onClose}>
      {!draft ? (
        <div className="col genie">
          <p className="small muted">Tell Genie what you need. It drafts a meeting or a message for your community, and you check it before it goes out.</p>
          <div className={`genie-input${listening ? ' live' : ''}`}>
            <textarea aria-label="What should Genie do?" rows={3} value={text} maxLength={600} autoFocus
              placeholder={listening ? 'Listening…' : 'e.g. Schedule a meeting at 3:30 today in SOIE'}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); understand(); } }} />
            <button type="button" className={`genie-mic${listening ? ' on' : ''}`} onClick={listen} aria-label={listening ? 'Stop listening' : 'Speak to Genie'} aria-pressed={listening}>
              {listening ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
          </div>
          {listening && <p className="xs" style={{ color: 'var(--danger)', fontWeight: 600 }}>● Listening… speak now</p>}
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {EXAMPLES.map((x) => <button key={x} type="button" className="chip" style={{ height: 'auto', minHeight: 34, padding: '6px 12px', textAlign: 'left' }} onClick={() => { setText(x); understand(x); }}>{x}</button>)}
          </div>
          {err && <p className="error-text" role="alert">{err}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={!text.trim() || busy} onClick={() => understand()}>
            <Sparkles size={18} />{busy ? 'Thinking…' : 'Make a draft'}
          </button>
        </div>
      ) : (
        <div className="col genie">
          <div className="seg" role="tablist" aria-label="Type">
            <button role="tab" aria-selected={draft.intent === 'EVENT'} onClick={() => set('intent', 'EVENT')}><CalendarClock size={15} style={{ verticalAlign: -3, marginRight: 6 }} />Meeting</button>
            <button role="tab" aria-selected={draft.intent === 'MESSAGE'} onClick={() => set('intent', 'MESSAGE')}><MessageSquare size={15} style={{ verticalAlign: -3, marginRight: 6 }} />Message</button>
          </div>

          <div className="field"><label htmlFor="gc">Community</label>
            <select id="gc" className="input" value={draft.communityId} onChange={(e) => set('communityId', e.target.value)}>
              <option value="">Choose a community…</option>
              {communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {!target && <span className="hint" style={{ color: 'var(--danger)' }}>{communities.length ? 'Genie could not tell which community. Pick one.' : 'Join a community first to post there.'}</span>}
            {target && draft.others.length > 0 && <span className="hint">Not right? Also matched: {draft.others.map((o) => o.name).join(', ')}</span>}
          </div>

          {draft.intent === 'EVENT' && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="field grow" style={{ minWidth: 190 }}><label htmlFor="ga">Date and time</label>
                <input id="ga" type="datetime-local" className="input" value={draft.at} onChange={(e) => set('at', e.target.value)} />
                {!atOk && <span className="hint" style={{ color: 'var(--danger)' }}>{draft.at ? 'This time has passed. Pick a later time.' : 'Add a date and time.'}</span>}
              </div>
              {!isGlobal && <div className="field grow" style={{ minWidth: 160 }}><label htmlFor="gp">Place <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
                <div className="input-wrap"><MapPin size={18} /><input id="gp" className="input" value={draft.place} onChange={(e) => set('place', e.target.value)} maxLength={120} placeholder="Room, office or Google Meet" /></div></div>}
            </div>
          )}
          {draft.intent === 'EVENT' && <div className="field"><label htmlFor="gt">Title</label><input id="gt" className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} maxLength={120} /></div>}
          <div className="field"><label htmlFor="gb">{draft.intent === 'EVENT' ? 'Details' : 'Message'}</label>
            <textarea id="gb" className="textarea" rows={5} value={draft.body} onChange={(e) => set('body', e.target.value)} maxLength={4000} /></div>

          {target && (
            <p className="xs muted">
              {draft.intent === 'EVENT'
                ? `Posts a meeting${draft.at ? ` for ${whenText(draft.at)}` : ''} in ${target.name}. Members get a notification and can tap “Going”.`
                : `Sends this message in ${target.name}'s chat.`}
            </p>
          )}
          <div className="row">
            <button className="btn btn-secondary" onClick={() => setDraft(null)}><ArrowLeft size={17} />Back</button>
            <button className="btn btn-primary grow" disabled={!ready || busy} onClick={send}><Send size={17} />{busy ? 'Sending…' : 'Send'}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
