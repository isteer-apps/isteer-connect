import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Megaphone, Image as ImageIcon, ScrollText, CalendarDays, AlignLeft } from 'lucide-react';
import TopBar from '../components/TopBar';
import MediaPicker from '../components/MediaPicker';
import { CommunityIcon, Loading } from '../components/Bits';
import { api } from '../api/client';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

const KINDS = [
  { id: 'TEXT', label: 'Post', icon: AlignLeft },
  { id: 'NOTICE', label: 'Notice', icon: FileText },
  { id: 'POSTER', label: 'Poster', icon: ImageIcon },
  { id: 'CIRCULAR', label: 'Circular', icon: ScrollText },
  { id: 'EVENT', label: 'Event', icon: CalendarDays }
];

export default function Compose() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [communities, setCommunities] = useState(null);
  const [slug, setSlug] = useState(params.get('c') || '');
  const [kind, setKind] = useState('TEXT');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [media, setMedia] = useState([]);
  const [eventAt, setEventAt] = useState('');
  const [eventPlace, setEventPlace] = useState('');
  const [schedule, setSchedule] = useState(false);
  const [publishAt, setPublishAt] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/communities?mine=true').then((list) => {
      const allowed = list.filter((c) => c.myStatus === 'APPROVED' && (c.type !== 'GLOBAL' || isAdmin));
      setCommunities(allowed);
      if (!slug && allowed.length) setSlug(allowed.find((c) => c.type !== 'GLOBAL')?.slug || allowed[0].slug);
    }).catch(() => setCommunities([]));
  }, [isAdmin]);

  const target = useMemo(() => communities?.find((c) => c.slug === slug), [communities, slug]);
  const isGlobal = target?.type === 'GLOBAL';
  const uploading = media.some((m) => m.progress < 1);
  const valid = target && (body.trim() || title.trim() || media.length) && !uploading && (kind !== 'EVENT' || eventAt) && (!schedule || publishAt);

  const submit = async (e) => {
    e.preventDefault(); if (!valid) return; setBusy(true);
    try {
      await api(`/communities/${target.id}/posts`, {
        method: 'POST',
        body: {
          kind: isGlobal ? 'ANNOUNCEMENT' : kind, title: title.trim() || null, body: body.trim(),
          media: media.map(({ url, mediaType, fileName, size }) => ({ url, mediaType, fileName, size })),
          eventAt: kind === 'EVENT' && eventAt ? new Date(eventAt).toISOString() : null,
          eventPlace: kind === 'EVENT' ? eventPlace.trim() || null : null,
          publishAt: schedule && publishAt ? new Date(publishAt).toISOString() : null
        }
      });
      toast(schedule ? 'Scheduled' : 'Posted');
      nav(`/c/${target.slug}`, { replace: true });
    } catch (ex) { toast(ex.message); } finally { setBusy(false); }
  };

  if (!communities) return <Loading />;
  return (
    <>
      <TopBar title={isGlobal ? 'Announcement' : 'New post'} back right={<button className="btn btn-primary btn-sm" disabled={!valid || busy} onClick={submit} style={{ marginRight: 4 }}>{schedule ? 'Schedule' : 'Post'}</button>} />
      <form className="page" onSubmit={submit}>
        <h1 className="desktop-only">{isGlobal ? 'Post to iSteer Global' : 'Create a post'}</h1>
        <div className="card card-pad col" style={{ gap: 16 }}>
          <div className="field"><label htmlFor="cm">Post in</label>
            <div className="row" style={{ gap: 10 }}>
              {target && (isGlobal ? <span className="center" style={{ width: 40, height: 40, borderRadius: 11, background: 'var(--brand)', color: '#fff' }}><Megaphone size={20} /></span> : <CommunityIcon c={target} size={40} />)}
              <select id="cm" className="input select grow" value={slug} onChange={(e) => setSlug(e.target.value)}>
                {communities.length === 0 && <option value="">Join a community first</option>}
                {communities.map((c) => <option key={c.id} value={c.slug}>{c.type === 'GLOBAL' ? 'iSteer Global (everyone)' : c.name}</option>)}
              </select>
            </div></div>
          {!isGlobal && (
            <div className="field"><span className="label">Type</span>
              <div className="hscroll" style={{ gap: 8 }}>
                {KINDS.map((k) => <button type="button" key={k.id} className={`chip ${kind === k.id ? 'active' : ''}`} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}><k.icon size={15} />{k.label}</button>)}
              </div></div>
          )}
          {(kind !== 'TEXT' || isGlobal) && <div className="field"><label htmlFor="pt">Title</label><input id="pt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={isGlobal ? 'e.g. Happy New Year, iSteer!' : 'Short headline'} /></div>}
          <div className="field"><label htmlFor="pb">{isGlobal ? 'Message' : 'Write something'}</label>
            <textarea id="pb" className="textarea" style={{ minHeight: 140 }} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} placeholder="What would you like to share?" /></div>
          {kind === 'EVENT' && !isGlobal && (
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <div className="field grow" style={{ minWidth: 200 }}><label htmlFor="ea">Date and time</label><input id="ea" type="datetime-local" className="input" value={eventAt} onChange={(e) => setEventAt(e.target.value)} required /></div>
              <div className="field grow" style={{ minWidth: 200 }}><label htmlFor="ep">Place</label><input id="ep" className="input" value={eventPlace} onChange={(e) => setEventPlace(e.target.value)} placeholder="e.g. Office terrace" /></div>
            </div>
          )}
          <div className="field"><span className="label">Photos, video or files</span><MediaPicker items={media} setItems={setMedia} /></div>
          {isAdmin && (
            <div className="col" style={{ gap: 10 }}>
              <div className="row"><span className="grow"><b className="small">Schedule for later</b><p className="xs muted">Great for New Year or festival greetings at midnight.</p></span>
                <button type="button" role="switch" aria-checked={schedule} aria-label="Schedule for later" className="switch" onClick={() => setSchedule(!schedule)} /></div>
              {schedule && <input type="datetime-local" className="input" aria-label="Publish at" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />}
            </div>
          )}
          {isGlobal && <p className="xs muted">Everyone gets a notification on their phone and browser.</p>}
        </div>
        <button className="btn btn-primary btn-lg desktop-only" disabled={!valid || busy}>{busy ? 'Posting…' : schedule ? 'Schedule post' : 'Post'}</button>
      </form>
    </>
  );
}
