import { useEffect, useState } from 'react';
import { useDebounce } from '../lib/useDebounce';
import { Search, X, Check } from 'lucide-react';
import Avatar from './Avatar';
import { api } from '../api/client';

export default function UserPicker({ selected, setSelected, excludeIds = [] }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const dq = useDebounce(q.trim(), 300);
  useEffect(() => {
    const ctrl = new AbortController();
    api(`/users?q=${encodeURIComponent(dq)}&limit=20`, { signal: ctrl.signal }).then(setResults).catch(() => {});
    return () => ctrl.abort();
  }, [dq]);
  const has = (u) => selected.some((s) => s.id === u.id);
  const toggle = (u) => setSelected(has(u) ? selected.filter((s) => s.id !== u.id) : [...selected, u]);
  return (
    <div className="col" style={{ gap: 10 }}>
      {selected.length > 0 && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {selected.map((u) => (
            <button type="button" key={u.id} className="chip" onClick={() => toggle(u)} aria-label={`Remove ${u.fullName}`}>
              <Avatar user={u} size={22} stone={false} />{u.fullName}<X size={14} />
            </button>
          ))}
        </div>
      )}
      <div className="input-wrap"><Search size={18} /><label htmlFor="up" className="sr-only">Search people</label><input id="up" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search colleagues by name" /></div>
      <div className="col" style={{ gap: 2, maxHeight: 280, overflowY: 'auto' }}>
        {results.filter((u) => !excludeIds.includes(u.id)).map((u) => (
          <button type="button" key={u.id} onClick={() => toggle(u)} className="row" style={{ border: 'none', background: has(u) ? 'var(--brand-50)' : 'transparent', borderRadius: 12, padding: 8, textAlign: 'left' }}>
            <Avatar user={u} size={38} />
            <span className="col grow" style={{ gap: 0 }}><span className="small bold">{u.fullName}</span><span className="xs muted">{u.designation || '@' + u.username}</span></span>
            <span className="center" style={{ width: 24, height: 24, borderRadius: 12, border: has(u) ? 'none' : '2px solid var(--line)', background: has(u) ? 'var(--brand)' : 'transparent', color: '#fff' }}>{has(u) && <Check size={15} strokeWidth={3} />}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
