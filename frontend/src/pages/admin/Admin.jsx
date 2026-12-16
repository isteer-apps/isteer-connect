import { useState } from 'react';
import { NavLink, useNavigate, useParams, Link } from 'react-router-dom';
import { Search, Megaphone, Check, X, Trash2, Clock } from 'lucide-react';
import TopBar from '../../components/TopBar';
import Avatar, { Stone } from '../../components/Avatar';
import Sheet from '../../components/Sheet';
import { CommunityIcon, Empty, Loading } from '../../components/Bits';
import { api } from '../../api/client';
import { useAsync } from '../../lib/useAsync';
import { useToast } from '../../state/toast';
import { useAuth } from '../../state/auth';
import { ago, dayjs } from '../../lib/time';
import { plural } from '../../lib/plural';

const TABS = [['overview', 'Overview'], ['approvals', 'Approvals'], ['employees', 'Employees & tenure'], ['announcements', 'Announcements'], ['reports', 'Reports']];

export default function Admin() {
  const { section = 'overview' } = useParams();
  const { isAdmin } = useAuth();
  if (!isAdmin) return <div className="page"><Empty title="Admins only" text="You don't have access to this page." /></div>;
  return (
    <>
      <TopBar title="Admin" back="/" />
      <div className="page wide">
        <div className="col" style={{ gap: 4 }}><h1>Admin</h1><p className="muted">Approve communities and members, manage tenure stones and post to everyone.</p></div>
        <div className="hscroll" role="tablist" style={{ gap: 8 }}>
          {TABS.map(([id, label]) => <NavLink key={id} to={`/admin/${id}`} role="tab" className={() => `chip ${section === id ? 'active' : ''}`}>{label}</NavLink>)}
        </div>
        {section === 'overview' && <Overview />}
        {section === 'approvals' && <Approvals />}
        {section === 'employees' && <Employees />}
        {section === 'announcements' && <Announcements />}
        {section === 'reports' && <Reports />}
      </div>
    </>
  );
}

function Overview() {
  const o = useAsync(() => api('/admin/overview'), []);
  const nav = useNavigate();
  if (!o.data) return <Loading />;
  const d = o.data;
  const tiles = [['Active employees', d.activeUsers, 'employees'], ['Pending approvals', d.pendingCommunities + d.pendingMembers, 'approvals'], ['Live communities', d.activeCommunities, null], ['Open reports', d.openReports, 'reports'], ['Posts this week', d.postsThisWeek, null], ['Scheduled announcements', d.scheduledPosts, 'announcements']];
  return (
    <div className="stat-grid">
      {tiles.map(([label, n, to]) => (
        <button key={label} className="stat" style={{ textAlign: 'left', cursor: to ? 'pointer' : 'default' }} onClick={() => to && nav(`/admin/${to}`)}>
          <span className="small muted">{label}</span><b style={{ color: label === 'Pending approvals' && n > 0 ? 'var(--danger)' : undefined }}>{n}</b>
        </button>
      ))}
    </div>
  );
}

function Approvals() {
  const toast = useToast();
  const cs = useAsync(() => api('/admin/communities?status=PENDING'), []);
  const ms = useAsync(() => api('/admin/join-requests'), []);
  const decideC = async (c, ok) => {
    try { await api(`/admin/communities/${c.id}/${ok ? 'approve' : 'reject'}`, { method: 'POST' }); cs.setData((d) => d.filter((x) => x.id !== c.id)); toast(ok ? `${c.name} is live` : 'Rejected'); } catch (e) { toast(e.message); }
  };
  const decideM = async (r, ok) => {
    try { await api(`/admin/join-requests/${r.community.id}/${r.user.id}/${ok ? 'approve' : 'reject'}`, { method: 'POST' }); ms.setData((d) => d.filter((x) => !(x.user.id === r.user.id && x.community.id === r.community.id))); toast(ok ? 'Approved' : 'Rejected'); } catch (e) { toast(e.message); }
  };
  return (
    <>
      <section className="card card-pad col">
        <h2>New community requests</h2>
        {cs.data?.length === 0 && <p className="small muted">Nothing waiting.</p>}
        {cs.data?.map((c) => (
          <div key={c.id} className="row" style={{ padding: '10px 0', borderTop: '1px solid var(--line-2)', flexWrap: 'wrap' }}>
            <CommunityIcon c={c} size={44} />
            <span className="col grow" style={{ gap: 1, minWidth: 180 }}><b className="small">{c.name}</b><span className="xs muted">By {c.createdBy?.fullName} · {plural(c.requestedMembers, 'member')} · {ago(c.createdAt)}</span>{c.description && <span className="xs">{c.description}</span>}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => decideC(c, false)}><X size={15} />Reject</button>
            <button className="btn btn-primary btn-sm" onClick={() => decideC(c, true)}><Check size={15} />Approve</button>
          </div>
        ))}
      </section>
      <section className="card card-pad col">
        <h2>People asking to join</h2>
        {ms.data?.length === 0 && <p className="small muted">Nothing waiting.</p>}
        {ms.data?.map((r) => (
          <div key={r.user.id + '-' + r.community.id} className="row" style={{ padding: '10px 0', borderTop: '1px solid var(--line-2)', flexWrap: 'wrap' }}>
            <Avatar user={r.user} size={42} />
            <span className="col grow" style={{ gap: 1, minWidth: 180 }}><b className="small">{r.user.fullName}</b><span className="xs muted">wants to join <b>{r.community.name}</b>{r.addedBy ? ` · added by ${r.addedBy.fullName}` : ''} · {ago(r.requestedAt)}</span></span>
            <button className="btn btn-secondary btn-sm" onClick={() => decideM(r, false)}><X size={15} />Reject</button>
            <button className="btn btn-primary btn-sm" onClick={() => decideM(r, true)}><Check size={15} />Approve</button>
          </div>
        ))}
      </section>
    </>
  );
}

function Employees() {
  const [q, setQ] = useState('');
  const list = useAsync(() => api(`/admin/users?q=${encodeURIComponent(q)}`), [q]);
  const [edit, setEdit] = useState(null);
  return (
    <section className="card card-pad col">
      <div className="row" style={{ flexWrap: 'wrap' }}><h2 className="grow">Employees &amp; tenure stones</h2>
        <div className="input-wrap" style={{ minWidth: 240 }}><Search size={17} /><label htmlFor="aq" className="sr-only">Search employees</label><input id="aq" className="input" style={{ height: 40 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" /></div></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th style={{ width: '32%' }}>Employee</th><th style={{ width: '16%' }}>Joined</th><th style={{ width: '14%' }}>Stone</th><th style={{ width: '12%' }}>Founder</th><th style={{ width: '12%' }}>Status</th><th style={{ width: '14%' }} /></tr></thead>
          <tbody>
            {list.data?.map((u) => (
              <tr key={u.id}>
                <td><Link to={`/u/${u.username}`} className="row" style={{ color: 'var(--ink)' }}><Avatar user={u} size={36} stone={false} /><span className="col" style={{ gap: 0 }}><b className="small">{u.fullName}</b><span className="xs muted">{u.email}</span></span></Link></td>
                <td>{u.joinedOn ? dayjs(u.joinedOn).format('D MMM YYYY') : <span className="muted">Not set</span>}</td>
                <td>{u.stone?.tier ? <span className="row" style={{ gap: 6 }}><Stone stone={u.stone} size={24} framed={false} />{u.stone.tier[0] + u.stone.tier.slice(1).toLowerCase()}</span> : <span className="muted">–</span>}</td>
                <td>{u.founder ? <Stone stone={{ tier: 'DIAMOND' }} size={24} framed={false} /> : <span className="muted">–</span>}</td>
                <td><span className={`badge ${u.status === 'ACTIVE' ? 'badge-success' : u.status === 'ALUMNI' ? 'badge-brand' : 'badge-danger'}`}>{u.status[0] + u.status.slice(1).toLowerCase()}</span>{u.role === 'ADMIN' && <span className="badge badge-orange" style={{ marginLeft: 4 }}>Admin</span>}</td>
                <td style={{ textAlign: 'right' }}><button className="btn btn-secondary btn-sm" onClick={() => setEdit(u)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <EditEmployee u={edit} onClose={() => setEdit(null)} onSaved={(nu) => { list.setData((d) => d.map((x) => (x.id === nu.id ? nu : x))); setEdit(null); }} />}
    </section>
  );
}

function EditEmployee({ u, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ joinedOn: u.joinedOn || '', founder: u.founder, role: u.role, status: u.status, designation: u.designation || '', team: u.team || '' });
  const save = async () => {
    try { onSaved(await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { ...f, joinedOn: f.joinedOn || null } })); toast('Saved'); } catch (e) { toast(e.message); }
  };
  return (
    <Sheet title={u.fullName} onClose={onClose}>
      <div className="col" style={{ gap: 14 }}>
        <div className="field"><label htmlFor="jo">Joined iSteer on</label><input id="jo" type="date" className="input" value={f.joinedOn} onChange={(e) => setF({ ...f, joinedOn: e.target.value })} /><span className="hint">Sets the tenure stone: Bronze 1–4 years, Silver at 5, Gold above 5.</span></div>
        <div className="row"><span className="grow"><b className="small">Founding member</b><p className="xs muted">Shows the diamond on their profile.</p></span><button role="switch" aria-checked={f.founder} aria-label="Founding member" className="switch" onClick={() => setF({ ...f, founder: !f.founder })} /></div>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div className="field grow"><label htmlFor="ds">Designation</label><input id="ds" className="input" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} /></div>
          <div className="field grow"><label htmlFor="tm">Team</label><input id="tm" className="input" value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })} /></div>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <div className="field grow"><label htmlFor="rl">Role</label><select id="rl" className="input select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="USER">Employee</option><option value="ADMIN">Admin</option></select></div>
          <div className="field grow"><label htmlFor="ss">Status</label><select id="ss" className="input select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="ACTIVE">Active</option><option value="ALUMNI">Alumni (left iSteer)</option><option value="DEACTIVATED">Deactivated</option></select></div>
        </div>
        <p className="xs muted">Alumni are moved to the iSteer Alumni community and lose access to the others. Deactivated users can't sign in.</p>
        <button className="btn btn-primary" onClick={save}>Save changes</button>
      </div>
    </Sheet>
  );
}

function Announcements() {
  const nav = useNavigate();
  const toast = useToast();
  const list = useAsync(() => api('/admin/scheduled'), []);
  const cancel = async (p) => {
    if (!window.confirm('Cancel this scheduled announcement?')) return;
    try { await api(`/posts/${p.id}`, { method: 'DELETE' }); list.setData((d) => d.filter((x) => x.id !== p.id)); toast('Cancelled'); } catch (e) { toast(e.message); }
  };
  return (
    <section className="card card-pad col">
      <div className="row"><h2 className="grow">Announcements</h2><button className="btn btn-primary btn-sm" onClick={() => nav('/compose?c=global')}><Megaphone size={16} />New announcement</button></div>
      <p className="small muted">Birthdays and work anniversaries are posted to iSteer Global automatically every morning.</p>
      <h3 style={{ marginTop: 6 }}>Scheduled</h3>
      {list.data?.length === 0 && <p className="small muted">Nothing scheduled.</p>}
      {list.data?.map((p) => (
        <div key={p.id} className="row" style={{ padding: '10px 0', borderTop: '1px solid var(--line-2)' }}>
          <span className="center" style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--orange-50)', color: 'var(--orange-600)' }}><Clock size={19} /></span>
          <span className="col grow" style={{ gap: 1 }}><b className="small">{p.title || p.body?.slice(0, 60)}</b><span className="xs muted">Goes out {dayjs(p.publishAt).format('ddd, D MMM YYYY · h:mm A')}</span></span>
          <button className="icon-btn" aria-label="Cancel" onClick={() => cancel(p)}><Trash2 size={18} /></button>
        </div>
      ))}
    </section>
  );
}

function Reports() {
  const toast = useToast();
  const list = useAsync(() => api('/admin/reports'), []);
  const resolve = async (r, action) => {
    try { await api(`/admin/reports/${r.id}/resolve`, { method: 'POST', body: { action } }); list.setData((d) => d.filter((x) => x.id !== r.id)); toast(action === 'DELETE' ? 'Post removed' : 'Dismissed'); } catch (e) { toast(e.message); }
  };
  return (
    <section className="card card-pad col">
      <h2>Reported posts</h2>
      {list.data?.length === 0 && <p className="small muted">No open reports.</p>}
      {list.data?.map((r) => (
        <div key={r.id} className="col" style={{ padding: '12px 0', borderTop: '1px solid var(--line-2)', gap: 8 }}>
          <span className="xs muted">Reported by {r.reporter.fullName} · {ago(r.createdAt)} · in {r.post.communityName}</span>
          <span className="small"><b>Reason:</b> {r.reason}</span>
          <div style={{ background: 'var(--bg)', borderRadius: 10, padding: 10 }} className="small"><b>{r.post.author?.fullName}:</b> {r.post.title || r.post.body}</div>
          <div className="row"><button className="btn btn-secondary btn-sm" onClick={() => resolve(r, 'DISMISS')}>Dismiss</button><button className="btn btn-danger btn-sm" onClick={() => resolve(r, 'DELETE')}><Trash2 size={15} />Remove post</button></div>
        </div>
      ))}
    </section>
  );
}
