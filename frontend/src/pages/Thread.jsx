import { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import PostCard from '../components/PostCard';
import MessageList from '../components/MessageList';
import ChatComposer from '../components/ChatComposer';
import { Loading, ErrorBox } from '../components/Bits';
import { api } from '../api/client';
import { subscribe } from '../api/realtime';
import { useAsync } from '../lib/useAsync';

export default function Thread() {
  const { postId } = useParams();
  const t = useAsync(() => api(`/posts/${postId}/thread`), [postId]);
  const bottom = useRef();
  useEffect(() => {
    if (!t.data) return;
    return subscribe(`/topic/community.${t.data.post.communityId}`, (e) => {
      if (e.type === 'thread_reply' && String(e.message.threadPostId) === String(postId)) {
        t.setData((d) => (d.replies.some((r) => r.id === e.message.id) ? d : { ...d, replies: [...d.replies, e.message] }));
        setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), 30);
      }
    });
  }, [t.data?.post.communityId, postId]);
  if (t.loading && !t.data) return <Loading />;
  if (t.error) return <ErrorBox error={t.error} onRetry={t.reload} />;
  const send = async ({ body, media }) => {
    const r = await api(`/posts/${postId}/thread`, { method: 'POST', body: { body, media } });
    t.setData((d) => (d.replies.some((x) => x.id === r.id) ? d : { ...d, replies: [...d.replies, r] }));
    setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), 30);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <TopBar title="Thread" back always />
      <div style={{ flex: 1, maxWidth: 820, width: '100%', margin: '0 auto' }}>
        <div style={{ padding: '14px 14px 0' }}><PostCard post={{ ...t.data.post, replyCount: 0, communityType: 'THREAD_VIEW' }} onChange={(p) => t.setData((d) => ({ ...d, post: p }))} /></div>
        <p className="xs bold muted" style={{ padding: '14px 18px 0', letterSpacing: '.06em' }}>{t.data.replies.length} {t.data.replies.length === 1 ? 'REPLY' : 'REPLIES'}</p>
        <MessageList items={t.data.replies} />
        <div ref={bottom} />
      </div>
      <div style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}><ChatComposer placeholder="Reply in thread" onSend={send} /></div>
    </div>
  );
}
