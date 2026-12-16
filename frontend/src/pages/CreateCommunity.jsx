import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ImagePlus, Users } from 'lucide-react';
import TopBar from '../components/TopBar';
import UserPicker from '../components/UserPicker';
import { CommunityIcon } from '../components/Bits';
import { api, uploadFile } from '../api/client';
import { COMMUNITY_COLORS } from '../config/brand';
import { useToast } from '../state/toast';
import { compressImage } from '../lib/media';

export default function CreateCommunity() {
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COMMUNITY_COLORS[0]);
  const [icon, setIcon] = useState(null);
  const [members, setMembers] = useState([]);
  const [busy, setBusy] = useState(false);
  const iconRef = useRef();

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      let iconUrl = null;
      if (icon) iconUrl = (await uploadFile(await compressImage(icon, 512), 'community')).url;
      await api('/communities', { method: 'POST', body: { name: name.trim(), description: description.trim(), color, iconUrl, memberIds: members.map((m) => m.id) } });
      toast('Sent for approval. It goes live once an admin approves it.');
      nav('/communities');
    } catch (ex) { toast(ex.message); } finally { setBusy(false); }
  };

  return (
    <>
      <TopBar title="New community" back="/communities" />
      <form className="page" onSubmit={submit}>
        <h1 className="desktop-only">Create a community</h1>
        <div className="card card-pad col" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 14 }}>
            <button type="button" onClick={() => iconRef.current.click()} aria-label="Community picture" style={{ border: 'none', padding: 0, background: 'none', position: 'relative' }}>
              {icon ? <img src={URL.createObjectURL(icon)} alt="" style={{ width: 64, height: 64, borderRadius: 18, objectFit: 'cover' }} /> : name.trim() ? <CommunityIcon c={{ name, color }} size={64} radius={18} /> : <span className="center" style={{ width: 64, height: 64, borderRadius: 18, background: color, color: '#fff' }}><Users size={28} /></span>}
              <span className="center" style={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: 13, background: '#fff', boxShadow: 'var(--shadow-2)', color: 'var(--brand)' }}><ImagePlus size={14} /></span>
            </button>
            <input ref={iconRef} type="file" accept="image/*" hidden onChange={(e) => setIcon(e.target.files[0] || null)} />
            <div className="field grow"><label htmlFor="cn">Name</label><input id="cn" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="e.g. Badminton Club" /></div>
          </div>
          <div className="field"><label htmlFor="cd">What's it about?</label><textarea id="cd" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="A line or two for people deciding to join" /></div>
          <div className="field"><span className="label">Colour</span>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              {COMMUNITY_COLORS.map((c) => (
                <button type="button" key={c} aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className="center"
                  style={{ width: 36, height: 36, borderRadius: 18, background: c, border: color === c ? '3px solid #fff' : 'none', boxShadow: color === c ? `0 0 0 2px ${c}` : 'none', color: '#fff' }}>{color === c && <Check size={16} strokeWidth={3} />}</button>
              ))}
            </div></div>
        </div>
        <div className="card card-pad col">
          <div className="col" style={{ gap: 2 }}><h2>Add members</h2><p className="small muted">They'll be added when the community is approved.</p></div>
          <UserPicker selected={members} setSelected={setMembers} />
        </div>
        <button className="btn btn-primary btn-lg" disabled={busy || name.trim().length < 3}>{busy ? 'Sending…' : 'Send for approval'}</button>
      </form>
    </>
  );
}
