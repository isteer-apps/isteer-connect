package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.*;
import com.isteer.connect.repo.DirectMessageRepo;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DmService {
    private final DirectMessageRepo dms;
    private final UserRepo users;
    private final UserService userService;
    private final StoryService stories;
    private final Views views;
    private final Realtime realtime;
    private final Notifier notifier;
    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public List<Dto.Conversation> conversations(Long me) {
        Map<Long, Dto.Conversation> out = new LinkedHashMap<>();
        Map<Long, Long> unread = new HashMap<>();
        List<DirectMessage> recent = dms.involving(me, PageRequest.of(0, 400));
        for (DirectMessage d : recent) {
            User other = d.getSender().getId().equals(me) ? d.getRecipient() : d.getSender();
            if (d.getRecipient().getId().equals(me) && d.getReadAt() == null) unread.merge(other.getId(), 1L, Long::sum);
        }
        for (DirectMessage d : recent) {
            User other = d.getSender().getId().equals(me) ? d.getRecipient() : d.getSender();
            out.computeIfAbsent(other.getId(), k -> new Dto.Conversation(views.user(other), dto(d, Map.of()), unread.getOrDefault(other.getId(), 0L)));
        }
        return new ArrayList<>(out.values());
    }

    @Transactional
    public Dto.ConversationDetail with(String username, Long me) {
        User other = userService.byUsername(username);
        Instant now = Instant.now();
        dms.markDeliveredFrom(me, other.getId(), now);
        if (dms.markRead(me, other.getId(), now) > 0) seenBy(me, other.getId(), now);
        List<DirectMessage> list = new ArrayList<>(dms.between(me, other.getId(), PageRequest.of(0, 200)));
        Collections.reverse(list);
        Map<Long, List<Long>> likes = likes(list.stream().map(DirectMessage::getId).toList());
        return new Dto.ConversationDetail(views.user(other), list.stream().map(d -> dto(d, likes)).toList());
    }

    /** The chat is open and a new message arrived: mark it read without reloading everything. */
    @Transactional
    public void markRead(String username, Long me) {
        User other = userService.byUsername(username);
        Instant now = Instant.now();
        dms.markDeliveredFrom(me, other.getId(), now);
        if (dms.markRead(me, other.getId(), now) > 0) seenBy(me, other.getId(), now);
    }

    /** The app is open (it asked for unread counts): everything waiting for me is now delivered. */
    @Transactional
    public void markDelivered(Long me) {
        List<Long> senders = dms.undeliveredSenders(me);
        if (senders.isEmpty()) return;
        Instant now = Instant.now();
        dms.markAllDelivered(me, now);
        Long meId = me;
        senders.forEach(s -> realtime.toUser(s, Map.of("type", "dm_status", "userId", meId, "status", "delivered", "at", now.toString())));
    }

    private void seenBy(Long me, Long other, Instant at) {
        realtime.toUser(other, Map.of("type", "dm_status", "userId", me, "status", "read", "at", at.toString()));
    }

    /** Like or unlike one message (either person in the chat can). */
    @Transactional
    public Dto.DmDto like(Long dmId, Long me, boolean on) {
        DirectMessage d = dms.findById(dmId).orElseThrow(() -> ApiException.notFound("Message not found."));
        Long sender = d.getSender().getId(), recipient = d.getRecipient().getId();
        if (!sender.equals(me) && !recipient.equals(me)) throw ApiException.notFound("Message not found.");
        if (on) jdbc.update("insert into dm_likes(dm_id, user_id) values (?, ?) on conflict do nothing", dmId, me);
        else jdbc.update("delete from dm_likes where dm_id = ? and user_id = ?", dmId, me);
        Dto.DmDto dto = dto(d, likes(List.of(dmId)));
        Long other = sender.equals(me) ? recipient : sender;
        realtime.toUser(other, Map.of("type", "dm_like", "message", dto));
        return dto;
    }

    private Map<Long, List<Long>> likes(Collection<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<Long, List<Long>> out = new HashMap<>();
        String in = String.join(",", Collections.nCopies(ids.size(), "?"));
        jdbc.query("select dm_id, user_id from dm_likes where dm_id in (" + in + ") order by created_at", rs -> {
            out.computeIfAbsent(rs.getLong(1), k -> new ArrayList<>()).add(rs.getLong(2));
        }, ids.toArray());
        return out;
    }

    @Transactional
    public Dto.DmDto send(Long me, String username, Dto.SendReq r, Long storyId) {
        User other = userService.byUsername(username);
        if (other.getId().equals(me)) throw ApiException.badRequest("You can't message yourself.");
        boolean empty = (r.body() == null || r.body().isBlank()) && (r.media() == null || r.media().isEmpty());
        if (empty) throw ApiException.badRequest("Type a message first.");
        User sender = users.findById(me).orElseThrow();
        DirectMessage d = new DirectMessage();
        d.setSender(sender);
        d.setRecipient(other);
        d.setStoryId(storyId);
        d.setBody(r.body() == null || r.body().isBlank() ? null : r.body().strip());
        d.setMedia(Views.toItems(r.media()));
        dms.save(d);
        Dto.DmDto dto = dto(d, Map.of());
        realtime.toUser(other.getId(), Map.of("type", "dm", "message", dto));
        String title = storyId != null ? sender.getFullName() + " replied to your story" : sender.getFullName();
        notifier.pushOnly(List.of(other.getId()), me, title, d.getBody() == null ? "Sent an attachment" : d.getBody(), "/dm/" + sender.getUsername(), "dm-" + me);
        return dto;
    }

    @Transactional
    public Dto.DmDto replyToStory(Long storyId, Long me, String body) {
        Story s = stories.requireActive(storyId);
        if (s.getAuthor().getId().equals(me)) throw ApiException.badRequest("You can't reply to your own story.");
        return send(me, s.getAuthor().getUsername(), new Dto.SendReq(body, List.of()), storyId);
    }

    public long unread(Long me) { return dms.countByRecipientIdAndReadAtIsNull(me); }

    private Dto.DmDto dto(DirectMessage d, Map<Long, List<Long>> likes) {
        return new Dto.DmDto(d.getId(), views.user(d.getSender(), Set.of()), d.getBody(), Views.media(d.getMedia()), d.getStoryId(), d.getCreatedAt(),
                d.getDeliveredAt(), d.getReadAt(), likes.getOrDefault(d.getId(), List.of()));
    }
}
