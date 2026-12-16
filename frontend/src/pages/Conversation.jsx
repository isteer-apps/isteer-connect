import { useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import TopBar from '../components/TopBar';
import Avatar from '../components/Avatar';
import MessageList from '../components/MessageList';
import ChatComposer from '../components/ChatComposer';
import { Loading, ErrorBox } from '../components/Bits';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useAuth } from '../state/auth';

export default function Conversation() {
  const { username } = useParams();
  const { refreshUnread } = useAuth();
  const c = useAsync(() => api(`/dm/${username}`), [username]);
  const bottom = useRef();
  useEffect(() => { if (c.data) { refreshUnread(); setTimeout(() => bottom.current?.scrollIntoView(), 30); } }, [c.data?.messages?.length]);
  useEffect(() => {
    const h = (e) => { if (e.detail?.type === 'dm' && e.detail.message.author.username === username) c.setData((d) => ({ ...d, messages: [...d.messages, e.detail.message] })); };
    window.addEventListener('isteer:event', h); return () => window.removeEventListener('isteer:event', h);
  }, [username]);
  if (c.loading && !c.data) return <Loading />;
  if (c.error) return <ErrorBox error={c.error} />;
  const send = async ({ body, media }) => {
    const m = await api(`/dm/${username}`, { method: 'POST', body: { body, media } });
    c.setData((d) => ({ ...d, messages: [...d.messages, m] }));
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <TopBar always back title={<Link to={`/u/${username}`} className="row" style={{ color: 'var(--ink)', gap: 10 }}><Avatar user={c.data.user} size={34} stone={false} /><span className="small bold">{c.data.user.fullName}</span></Link>} />
      <div style={{ flex: 1, maxWidth: 820, width: '100%', margin: '0 auto' }}><MessageList items={c.data.messages} showNames={false} /><div ref={bottom} /></div>
      <div style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}><ChatComposer placeholder={`Message ${c.data.user.fullName.split(' ')[0]}`} onSend={send} /></div>
    </div>
  );
}
