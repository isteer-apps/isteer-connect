package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.*;
import com.isteer.connect.repo.DirectMessageRepo;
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
public class DmService {
    private final DirectMessageRepo dms;
    private final UserRepo users;
    private final UserService userService;
    private final StoryService stories;
    private final Views views;
    private final Realtime realtime;
    private final Notifier notifier;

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
            out.computeIfAbsent(other.getId(), k -> new Dto.Conversation(views.user(other), dto(d), unread.getOrDefault(other.getId(), 0L)));
        }
        return new ArrayList<>(out.values());
    }

    @Transactional
    public Dto.ConversationDetail with(String username, Long me) {
        User other = userService.byUsername(username);
        dms.markRead(me, other.getId(), Instant.now());
        List<DirectMessage> list = new ArrayList<>(dms.between(me, other.getId(), PageRequest.of(0, 200)));
        Collections.reverse(list);
        return new Dto.ConversationDetail(views.user(other), list.stream().map(this::dto).toList());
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
        Dto.DmDto dto = dto(d);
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

    private Dto.DmDto dto(DirectMessage d) {
        return new Dto.DmDto(d.getId(), views.user(d.getSender(), Set.of()), d.getBody(), Views.media(d.getMedia()), d.getStoryId(), d.getCreatedAt());
    }
}
