import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, MoreHorizontal, Pencil, Plus, Search, Trash2, UsersRound } from 'lucide-react';
import { api } from '@shared/api';
import { Avatar, Confirm, Dropdown, Modal, useLoad, useToast } from '@shared/ui';
import { useAdmin } from '../state';

const COLORS = ['#077BB1', '#125C7E', '#F6853C', '#16A34A', '#7C3AED', '#DB2777', '#0E7490', '#B45309', '#475569'];

export default function Groups() {
  const a = useAdmin();
  const nav = useNavigate();
  const toast = useToast();
  const [edit, setEdit] = useState(null); // null | {} (new) | group
  const [del, setDel] = useState(null);

  return (
    <div>
      <div className="ph">
        <div><h1>Groups</h1><p className="sub">Group people by team or project to see their insights together.</p></div>
        <button className="btn" onClick={() => setEdit({})}><Plus size={17} />New group</button>
      </div>
      {a.groups.length === 0 ? (
        <div className="card empty"><UsersRound size={32} /><p className="bold" style={{ color: 'var(--ink)' }}>No groups yet</p>
          <p className="small" style={{ marginBottom: 14 }}>For example: Workato team, Freshers 2026, Client A project.</p>
          <button className="btn soft sm" onClick={() => setEdit({})}><Plus size={15} />Create the first group</button></div>
      ) : (
        <div className="gcards">
          {a.groups.map((g) => (
            <div key={g.id} className="card gcard">
              <div className="row">
                <span className="swatch" style={{ background: g.color }}><UsersRound size={19} /></span>
                <div className="grow" style={{ minWidth: 0 }}><h3 className="ellipsis">{g.name}</h3><p className="tiny muted">{g.members.length} {g.members.length === 1 ? 'person' : 'people'}</p></div>
                <Dropdown trigger={({ toggle }) => <button className="icon-btn" onClick={toggle} aria-label="Group options"><MoreHorizontal size={19} /></button>}>
                  <button onClick={() => setEdit(g)}><Pencil size={15} />Edit</button>
                  <button onClick={() => setDel(g)} style={{ color: 'var(--danger)' }}><Trash2 size={15} />Delete</button>
                </Dropdown>
              </div>
              {g.description && <p className="small muted">{g.description}</p>}
              <div className="row between">
                <span className="faces">{g.members.slice(0, 6).map((m) => <Avatar key={m.id} person={m} size={28} />)}{g.members.length > 6 && <span className="avatar" style={{ width: 28, height: 28, fontSize: 11, background: 'var(--line)', color: 'var(--ink-2)' }}>+{g.members.length - 6}</span>}</span>
                <button className="btn soft sm" onClick={() => { a.setGroup(g.id); nav('/insights'); }}><BarChart3 size={15} />Insights</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <GroupEditor group={edit} onClose={() => setEdit(null)} onSaved={() => { a.reloadGroups(); setEdit(null); toast('Group saved'); }} />}
      {del && <Confirm title={`Delete "${del.name}"?`} text="The people stay in Pulse; only the group is removed." confirmText="Delete" danger
        onConfirm={async () => { await api(`/pulse/admin/groups/${del.id}`, { method: 'DELETE' }); a.reloadGroups(); toast('Group deleted'); }} onClose={() => setDel(null)} />}
    </div>
  );
}

function GroupEditor({ group, onClose, onSaved }) {
  const isNew = !group.id;
  const [name, setName] = useState(group.name || '');
  const [description, setDescription] = useState(group.description || '');
  const [color, setColor] = useState(group.color || COLORS[0]);
  const [members, setMembers] = useState(() => new Set((group.members || []).map((m) => m.id)));
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const people = useLoad(() => api('/pulse/admin/people?all=true'), []);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (people.data || []).filter((r) => !t || r.person.name.toLowerCase().includes(t) || r.person.email.toLowerCase().includes(t));
  }, [people.data, q]);
  const toggle = (id) => setMembers((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const save = async () => {
    if (!name.trim()) { setError('Give the group a name.'); return; }
    setBusy(true); setError(null);
    try {
      const body = { name: name.trim(), description: description.trim() || null, color, memberIds: [...members] };
      await api(isNew ? '/pulse/admin/groups' : `/pulse/admin/groups/${group.id}`, { method: isNew ? 'POST' : 'PUT', body });
      onSaved();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'New group' : 'Edit group'} onClose={onClose} wide
      footer={<><span className="small muted grow">{members.size} selected</span><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={save} disabled={busy}>{busy && <span className="spinner" />}Save</button></>}>
      <div className="col" style={{ gap: 16 }}>
        <div className="field"><label className="label" htmlFor="gn">Name</label><input id="gn" className="input" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} placeholder="e.g. Workato team" /></div>
        <div className="field"><label className="label" htmlFor="gd">Description <span className="muted">(optional)</span></label><input id="gd" className="input" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} /></div>
        <div className="field"><span className="label">Colour</span>
          <div className="swatches">{COLORS.map((c) => <button key={c} type="button" className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={'Colour ' + c} />)}</div></div>
        <div className="field">
          <span className="label">People</span>
          <div className="search"><Search size={16} /><input className="input" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="pick-list">
            {!people.data ? <div className="skeleton" style={{ height: 120, margin: 10 }} /> : list.length === 0 ? <p className="muted small" style={{ padding: 14 }}>No one found. People appear after they sign in to Pulse once.</p> : list.map((r) => (
              <label key={r.person.id} className="pick">
                <input type="checkbox" checked={members.has(r.person.id)} onChange={() => toggle(r.person.id)} />
                <Avatar person={r.person} size={28} />
                <span className="grow" style={{ minWidth: 0 }}><span className="small bold" style={{ display: 'block' }}>{r.person.name}</span><span className="tiny muted ellipsis" style={{ display: 'block' }}>{r.person.email}</span></span>
              </label>
            ))}
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
      </div>
    </Modal>
  );
}
