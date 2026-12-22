package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.*;
import com.isteer.connect.repo.MemberRepo;
import com.isteer.connect.repo.MessageRepo;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MessageService {
    private final MessageRepo messages;
    private final UserRepo users;
    private final CommunityService communities;
    private final PostService posts;
    private final PostAssembler assembler;
    private final Views views;
    private final Realtime realtime;
    private final Notifier notifier;
    private final MemberRepo members;

    /** Inbox → Communities tab: every chat I'm in, newest activity first. */
    @Transactional(readOnly = true)
    public List<Dto.CommunityChat> inbox(Long me) {
        List<Dto.CommunityChat> out = new ArrayList<>();
        for (CommunityMember m : members.findByUserId(me)) {
            Community c = m.getCommunity();
            if (!m.isApproved() || c.isGlobal() || c.isHidden() || c.getStatus() != Enums.CommunityStatus.ACTIVE) continue;
            List<Message> last = messages.chat(c.getId(), Long.MAX_VALUE, PageRequest.of(0, 1));
            Dto.MessageDto lastDto = last.isEmpty() ? null : assembler.messages(last).get(0);
            Instant since = m.getLastReadMessagesAt() == null ? Instant.EPOCH : m.getLastReadMessagesAt();
            long unread = messages.unread(c.getId(), since, me);
            out.add(new Dto.CommunityChat(views.ref(c), lastDto, unread, m.isMuted()));
        }
        out.sort(Comparator.comparing((Dto.CommunityChat x) -> x.lastMessage() == null ? Instant.EPOCH : x.lastMessage().createdAt()).reversed());
        return out;
    }

    /** How many community chats have something I haven't read (for the message icon badge). */
    @Transactional(readOnly = true)
    public long unreadChats(Long me) {
        return inbox(me).stream().filter(x -> x.unread() > 0 && !x.muted()).count();
    }

    @Transactional(readOnly = true)
    public List<Dto.MessageDto> chat(Long communityId, Long me, boolean admin, Long before) {
        Community c = communities.requireAccess(communityId, me, admin);
        if (c.isGlobal()) throw ApiException.badRequest("iSteer Global has no chat.");
        return assembler.messages(messages.chat(communityId, before == null ? Long.MAX_VALUE : before, PageRequest.of(0, 50)));
    }

    @Transactional
    public Dto.MessageDto send(Long communityId, Long me, boolean admin, Dto.SendReq r) {
        Community c = communities.requireAccess(communityId, me, admin);
        if (c.isGlobal()) throw ApiException.badRequest("iSteer Global has no chat.");
        User author = users.findById(me).orElseThrow();
        Message m = build(c.getId(), author, null, r);
        Dto.MessageDto dto = assembler.message(m, views.activeStoryAuthors(List.of(me)));
        realtime.toCommunity(c.getId(), Map.of("type", "message", "message", dto));
        communities.markMessagesRead(c.getId(), me);
        String text = m.getBody() != null ? m.getBody() : "Sent an attachment";
        notifier.pushOnly(communities.audience(c, false), me, c.getName() + " · " + author.getFullName(), text,
                "/c/" + c.getSlug() + "/messages", "chat-" + c.getId());
        Set<Long> mentioned = new HashSet<>(notifier.mentioned(m.getBody()));
        mentioned.retainAll(new HashSet<>(communities.audience(c, true)));
        notifier.notify(mentioned, author, "MENTION", author.getFullName() + " mentioned you in " + c.getName(), text, "/c/" + c.getSlug() + "/messages");
        return dto;
    }

    @Transactional(readOnly = true)
    public Dto.ThreadDto thread(Long postId, Long me, boolean admin) {
        Post p = posts.requireVisible(postId, me, admin);
        return new Dto.ThreadDto(assembler.one(p, me), assembler.messages(messages.thread(postId)));
    }

    @Transactional
    public Dto.MessageDto reply(Long postId, Long me, boolean admin, Dto.SendReq r) {
        Post p = posts.requireVisible(postId, me, admin);
        Community c = p.getCommunity();
        if (c.isGlobal()) throw ApiException.badRequest("Announcements can't be replied to.");
        User author = users.findById(me).orElseThrow();
        Set<Long> notify = new LinkedHashSet<>(messages.threadParticipants(postId));
        if (p.getAuthor() != null) notify.add(p.getAuthor().getId());
        Message m = build(c.getId(), author, postId, r);
        Dto.MessageDto dto = assembler.message(m, views.activeStoryAuthors(List.of(me)));
        realtime.toCommunity(c.getId(), Map.of("type", "thread_reply", "message", dto));
        String about = p.getTitle() != null ? p.getTitle() : p.getBody() == null ? "a post" : Notifier.cut(p.getBody(), 60);
        notify.addAll(notifier.mentioned(m.getBody()));
        notifier.notify(notify, author, "REPLY", author.getFullName() + " replied in " + c.getName(),
                (m.getBody() == null ? "Sent an attachment" : m.getBody()) + " · on “" + about + "”", "/c/" + c.getSlug() + "/thread/" + postId);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<Dto.ThreadSummary> threads(Long communityId, Long me, boolean admin, int limit) {
        communities.requireAccess(communityId, me, admin);
        List<Dto.ThreadSummary> out = new ArrayList<>();
        for (Object[] row : messages.activeThreads(communityId, PageRequest.of(0, Math.min(limit, 20)))) {
            Long postId = (Long) row[0];
            Post p;
            try { p = posts.require(postId); } catch (ApiException e) { continue; }
            List<Message> replies = messages.thread(postId);
            List<Message> last = replies.subList(Math.max(0, replies.size() - 2), replies.size());
            out.add(new Dto.ThreadSummary(assembler.one(p, me), replies.size(), (Instant) row[1], assembler.messages(last)));
        }
        return out;
    }

    private Message build(Long communityId, User author, Long threadPostId, Dto.SendReq r) {
        boolean empty = (r.body() == null || r.body().isBlank()) && (r.media() == null || r.media().isEmpty());
        if (empty) throw ApiException.badRequest("Type a message first.");
        Message m = new Message();
        m.setCommunityId(communityId);
        m.setAuthor(author);
        m.setThreadPostId(threadPostId);
        m.setBody(r.body() == null || r.body().isBlank() ? null : r.body().strip());
        m.setMedia(Views.toItems(r.media()));
        return messages.save(m);
    }
}
