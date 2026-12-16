import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Avatar from './Avatar';
import { CommunityIcon } from './Bits';
import { useAuth } from '../state/auth';

export default function StoryStrip({ groups = [], onOpen, showAdd = true }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const myIdx = groups.findIndex((x) => x.kind === 'USER' && x.user.id === user.id);
  return (
    <div className="hscroll story-strip" role="list" aria-label="Stories">
      {showAdd && (
        <div role="listitem" className="story-item">
          <span style={{ position: 'relative' }}>
            {myIdx >= 0
              ? <Avatar user={user} size={66} ring stone={false} onClick={() => onOpen(myIdx)} />
              : <Avatar user={user} size={66} stone={false} onClick={() => nav('/stories/new')} />}
            <button className="story-add" aria-label="Add to your story" onClick={() => nav('/stories/new')}><Plus size={13} strokeWidth={3} /></button>
          </span>
          <span className="name muted">Your story</span>
        </div>
      )}
      {groups.map((gr, i) => (i === myIdx ? null : (
        <div role="listitem" key={gr.key} className="story-item">
          {gr.kind === 'COMMUNITY' ? (
            <button className={`avatar ring ${gr.allSeen ? 'seen' : ''}`} style={{ width: 66, height: 66, border: 'none', padding: 3 }} onClick={() => onOpen(i)} aria-label={`${gr.community.name} story`}>
              <span className="avatar-inner center" style={{ background: gr.community.color }}><CommunityIcon c={gr.community} size={55} radius={28} /></span>
            </button>
          ) : (
            <Avatar user={gr.user} size={66} ring seen={gr.allSeen} stone={false} onClick={() => onOpen(i)} />
          )}
          <span className="name">{gr.kind === 'COMMUNITY' ? gr.community.name : gr.user.fullName.split(' ')[0]}</span>
        </div>
      )))}
    </div>
  );
}
