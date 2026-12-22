import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Pause, Play, Send, Heart, Eye, Trash2, Volume2, VolumeX } from 'lucide-react';
import Avatar from './Avatar';
import { CommunityIcon } from './Bits';
import Sheet from './Sheet';
import { api, fileUrl } from '../api/client';
import { ago } from '../lib/time';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';

const IMAGE_MS = 5500;

/** groups: [{ key, kind, user, community, stories: [...] }] */
export default function StoryViewer({ groups, startGroup = 0, onClose, onSeen, onDeleted }) {
  const { user } = useAuth();
  const toast = useToast();
  const [g, setG] = useState(startGroup);
  const [s, setS] = useState(() => {
    const first = groups[startGroup]?.stories.findIndex((x) => !x.seen);
    return first > 0 ? first : 0;
  });
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(true);
  const [reply, setReply] = useState('');
  const [viewers, setViewers] = useState(null);
  const [likes, setLikes] = useState({}); // storyId -> liked (local override)
  const videoRef = useRef();
  const raf = useRef();
  const started = useRef(0);
  const elapsed = useRef(0);

  const group = groups[g];
  const story = group?.stories[s];

  const next = useCallback(() => {
    if (!group) return;
    if (s < group.stories.length - 1) { setS(s + 1); return; }
    if (g < groups.length - 1) { setG(g + 1); setS(0); return; }
    onClose();
  }, [g, s, group, groups.length, onClose]);
  const prev = () => {
    if (s > 0) { setS(s - 1); return; }
    if (g > 0) { setG(g - 1); setS(groups[g - 1].stories.length - 1); }
  };

  // mark as seen
  useEffect(() => {
    if (!story) return;
    setProgress(0); elapsed.current = 0; started.current = performance.now();
    if (!story.seen && story.author?.id !== user.id) {
      api(`/stories/${story.id}/view`, { method: 'POST' }).catch(() => {});
      onSeen?.(story.id);
    }
  }, [story?.id]);

  // timer for images/text
  useEffect(() => {
    if (!story || story.mediaType === 'VIDEO') return;
    const tick = (t) => {
      if (!paused) {
        const total = elapsed.current + (t - started.current);
        const p = Math.min(1, total / IMAGE_MS);
        setProgress(p);
        if (p >= 1) { next(); return; }
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [story?.id, paused, next]);

  useEffect(() => {
    if (paused) elapsed.current += performance.now() - started.current; else started.current = performance.now();
    const v = videoRef.current; if (v) { paused ? v.pause() : v.play().catch(() => {}); }
  }, [paused]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const ov = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ov; };
  });

  if (!story) return null;
  const mine = story.author?.id === user.id;

  const sendReply = async (text) => {
    if (!text.trim()) return;
    try { await api(`/stories/${story.id}/reply`, { method: 'POST', body: { body: text } }); setReply(''); toast(`Sent to ${story.author.fullName.split(' ')[0]}`); }
    catch (e) { toast(e.message); }
  };
  const showViewers = async () => {
    setPaused(true);
    try { setViewers(await api(`/stories/${story.id}/viewers`)); } catch (e) { toast(e.message); }
  };
  const liked = likes[story.id] ?? !!story.liked;
  const toggleLike = async () => {
    const on = !liked;
    setLikes((m) => ({ ...m, [story.id]: on }));
    if (on && navigator.vibrate) navigator.vibrate(12);
    try { await api(`/stories/${story.id}/like`, { method: on ? 'POST' : 'DELETE' }); story.liked = on; }
    catch (e) { setLikes((m) => ({ ...m, [story.id]: !on })); toast(e.message); }
  };
  const block = (e) => e.preventDefault();
  const del = async () => {
    if (!window.confirm('Delete this story?')) return;
    try { await api(`/stories/${story.id}`, { method: 'DELETE' }); onDeleted?.(story.id); toast('Story deleted'); onClose(); } catch (e) { toast(e.message); }
  };

  return (
    <div className="sv no-select" role="dialog" aria-label="Story" onContextMenu={block} onDragStart={block}>
      <div className="sv-frame" style={{ background: story.mediaType === 'TEXT' ? (story.bgColor || '#077BB1') : '#000' }}>
        <div className="sv-media">
          {story.mediaType === 'IMAGE' && <img src={fileUrl(story.mediaUrl)} alt="" draggable={false} onContextMenu={block} />}
          {story.mediaType === 'VIDEO' && (
            <video ref={videoRef} key={story.id} src={fileUrl(story.mediaUrl)} autoPlay playsInline muted={muted}
              controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture disableRemotePlayback onContextMenu={block}
              onTimeUpdate={(e) => setProgress(e.target.currentTime / (e.target.duration || 1))} onEnded={next} />
          )}
          {story.mediaType === 'TEXT' && <div className="sv-text">{story.text}</div>}
        </div>
        {story.mediaType !== 'TEXT' && story.text && <div className="sv-caption">{story.text}</div>}

        <div className="sv-top">
          <div className="sv-bars">
            {group.stories.map((x, i) => <span key={x.id} className="sv-bar"><i style={{ width: `${i < s ? 100 : i === s ? progress * 100 : 0}%` }} /></span>)}
          </div>
          <div className="row" style={{ color: '#fff' }}>
            {group.kind === 'COMMUNITY'
              ? <CommunityIcon c={group.community} size={38} radius={11} />
              : <Avatar user={story.author} size={38} stone={false} />}
            <div className="col grow" style={{ gap: 0 }}>
              <span className="small bold">
                {group.kind === 'COMMUNITY' ? group.community.name : story.author.fullName}
                {story.community && group.kind !== 'COMMUNITY' && <span style={{ fontWeight: 400, opacity: .85 }}> in {story.community.name}</span>}
              </span>
              <span className="xs" style={{ opacity: .85 }}>{group.kind === 'COMMUNITY' ? `${story.author.fullName} · ` : ''}{ago(story.createdAt)}</span>
            </div>
            {story.mediaType === 'VIDEO' && <button className="icon-btn" onClick={() => setMuted(!muted)} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={21} /> : <Volume2 size={21} />}</button>}
            <button className="icon-btn" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play' : 'Pause'}>{paused ? <Play size={21} /> : <Pause size={21} />}</button>
            <button className="icon-btn" onClick={onClose} aria-label="Close story"><X size={24} /></button>
          </div>
        </div>

        <button className="sv-tap" style={{ left: 0 }} aria-label="Previous story" onClick={prev} />
        <button className="sv-tap" style={{ right: 0 }} aria-label="Next story" onClick={next}
          onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => paused && setPaused(false)} />

        <div className="sv-bottom">
          {mine ? (
            <>
              <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }} onClick={showViewers}><Eye size={17} />{story.viewCount || 0} views</button>
              <span className="spacer" />
              <button className="icon-btn" onClick={del} aria-label="Delete story"><Trash2 size={20} /></button>
            </>
          ) : (
            <>
              <label htmlFor="sreply" className="sr-only">Reply</label>
              <input id="sreply" value={reply} onChange={(e) => setReply(e.target.value)} onFocus={() => setPaused(true)} onBlur={() => !reply && setPaused(false)}
                onKeyDown={(e) => e.key === 'Enter' && sendReply(reply)} placeholder={`Reply to ${story.author.fullName.split(' ')[0]}…`} />
              <button className={`icon-btn sv-like${liked ? ' on' : ''}`} aria-label={liked ? 'Unlike story' : 'Like story'} aria-pressed={liked} onClick={toggleLike}>
                <Heart size={24} fill={liked ? 'currentColor' : 'none'} />
              </button>
              <button className="icon-btn" aria-label="Send reply" disabled={!reply.trim()} onClick={() => sendReply(reply)}><Send size={21} /></button>
            </>
          )}
        </div>
      </div>
      {viewers && (
        <Sheet title={`Viewed by ${viewers.length}`} onClose={() => { setViewers(null); setPaused(false); }}>
          <div className="col">
            {viewers.length === 0 && <p className="muted small">No views yet.</p>}
            {viewers.map((v) => (
              <Link key={v.user.id} to={`/u/${v.user.username}`} className="row" style={{ color: 'var(--ink)' }} onClick={onClose}>
                <Avatar user={v.user} size={40} /><span className="col grow" style={{ gap: 0 }}><span className="small bold">{v.user.fullName}</span><span className="xs muted">{ago(v.viewedAt)}</span></span>
                {v.liked && <Heart size={18} color="#ED4956" fill="#ED4956" aria-label="Liked" />}
              </Link>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
