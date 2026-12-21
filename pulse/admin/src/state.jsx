import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { api } from '@shared/api';

/* ---------- shared admin state: groups list + filters (kept while moving between pages) ---------- */
const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

export const RANGES = [
  { key: '7d', label: 'Last 7 days', get: () => [dayjs().subtract(6, 'day'), dayjs()] },
  { key: '30d', label: 'Last 30 days', get: () => [dayjs().subtract(29, 'day'), dayjs()] },
  { key: 'week', label: 'This week', get: () => [dayjs().subtract((dayjs().day() + 6) % 7, 'day'), dayjs()] },
  { key: 'lastweek', label: 'Last week', get: () => { const s = dayjs().subtract((dayjs().day() + 6) % 7 + 7, 'day'); return [s, s.add(6, 'day')]; } },
  { key: 'month', label: 'This month', get: () => [dayjs().startOf('month'), dayjs()] },
  { key: 'lastmonth', label: 'Last month', get: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
  { key: '90d', label: 'Last 90 days', get: () => [dayjs().subtract(89, 'day'), dayjs()] }
];

export function AdminProvider({ children }) {
  const [groups, setGroups] = useState([]);
  const [unread, setUnread] = useState(0);
  const [filters, setFilters] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('pulse.admin.filters')) || { group: null, range: '30d' }; } catch { return { group: null, range: '30d' }; }
  });
  useEffect(() => { try { sessionStorage.setItem('pulse.admin.filters', JSON.stringify(filters)); } catch { /* ignore */ } }, [filters]);
  const reloadGroups = useCallback(() => api('/pulse/admin/groups').then(setGroups).catch(() => {}), []);
  const reloadUnread = useCallback(() => api('/pulse/admin/inbox').then((t) => setUnread(t.reduce((a, x) => a + x.unread, 0))).catch(() => {}), []);
  useEffect(() => { reloadGroups(); reloadUnread(); }, [reloadGroups, reloadUnread]);
  const value = useMemo(() => {
    const r = RANGES.find((x) => x.key === filters.range) || RANGES[1];
    const [f, t] = r.get();
    const group = groups.find((g) => g.id === filters.group) ? filters.group : null;
    return {
      groups, reloadGroups, unread, reloadUnread,
      group, range: r.key, rangeLabel: r.label, from: f.format('YYYY-MM-DD'), to: t.format('YYYY-MM-DD'),
      setGroup: (g) => setFilters((x) => ({ ...x, group: g })), setRange: (k) => setFilters((x) => ({ ...x, range: k })),
      query: (extra = '') => `from=${f.format('YYYY-MM-DD')}&to=${t.format('YYYY-MM-DD')}${group ? `&group=${group}` : ''}${extra}`
    };
  }, [groups, filters, unread, reloadGroups, reloadUnread]);
  return <AdminCtx.Provider value={value}>{children}</AdminCtx.Provider>;
}

