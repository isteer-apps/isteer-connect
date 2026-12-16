package com.isteer.connect.service;

import com.isteer.connect.domain.*;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** Builds PostDto lists with all counts loaded in a handful of grouped queries. */
@Component
@RequiredArgsConstructor
public class PostAssembler {
    private final ReactionRepo reactions;
    private final RsvpRepo rsvps;
    private final MessageRepo messages;
    private final Views views;

    public Dto.PostDto one(Post p, Long me) { return many(List.of(p), me).get(0); }

    public List<Dto.PostDto> many(List<Post> list, Long me) {
        if (list.isEmpty()) return List.of();
        List<Long> ids = list.stream().map(Post::getId).toList();
        Map<Long, Map<String, Long>> rc = new HashMap<>();
        for (Object[] r : reactions.counts(ids)) rc.computeIfAbsent((Long) r[0], k -> new LinkedHashMap<>()).put(r[1].toString(), (Long) r[2]);
        Map<Long, Enums.ReactionType> mine = reactions.findByPostIdInAndUserId(ids, me).stream()
                .collect(Collectors.toMap(PostReaction::getPostId, PostReaction::getType));
        Map<Long, Long> replies = new HashMap<>();
        for (Object[] r : messages.replyStats(ids)) replies.put((Long) r[0], (Long) r[1]);
        List<Long> eventIds = list.stream().filter(p -> p.getEventAt() != null).map(Post::getId).toList();
        Map<Long, long[]> rs = new HashMap<>();
        Map<Long, Boolean> myRs = new HashMap<>();
        if (!eventIds.isEmpty()) {
            for (Object[] r : rsvps.counts(eventIds)) rs.computeIfAbsent((Long) r[0], k -> new long[2])[(Boolean) r[1] ? 0 : 1] = (Long) r[2];
            rsvps.findByPostIdInAndUserId(eventIds, me).forEach(r -> myRs.put(r.getPostId(), r.isGoing()));
        }
        Set<Long> authorIds = list.stream().filter(p -> p.getAuthor() != null).map(p -> p.getAuthor().getId()).collect(Collectors.toSet());
        Set<Long> ws = views.activeStoryAuthors(authorIds);

        List<Dto.PostDto> out = new ArrayList<>();
        for (Post p : list) {
            Community c = p.getCommunity();
            Dto.EventInfo ev = null;
            if (p.getEventAt() != null) {
                long[] n = rs.getOrDefault(p.getId(), new long[2]);
                ev = new Dto.EventInfo(p.getEventAt(), p.getEventPlace(), n[0], n[1], myRs.get(p.getId()));
            }
            out.add(new Dto.PostDto(p.getId(), c.getId(), c.getSlug(), c.getName(), c.getColor(), c.getType(), p.getKind(), p.getTitle(),
                    p.getBody(), Views.media(p.getMedia()), views.user(p.getAuthor(), ws), p.getCreatedAt(), p.getPublishedAt(), p.getPublishAt(),
                    !p.isPublished(), p.isPinned(), rc.getOrDefault(p.getId(), Map.of()), mine.get(p.getId()),
                    replies.getOrDefault(p.getId(), 0L), ev));
        }
        return out;
    }

    public Dto.MessageDto message(Message m, Set<Long> ws) {
        return new Dto.MessageDto(m.getId(), m.getCommunityId(), m.getThreadPostId(), views.user(m.getAuthor(), ws), m.getBody(),
                Views.media(m.getMedia()), m.getCreatedAt());
    }

    public List<Dto.MessageDto> messages(List<Message> list) {
        Set<Long> ws = views.activeStoryAuthors(list.stream().filter(m -> m.getAuthor() != null).map(m -> m.getAuthor().getId()).collect(Collectors.toSet()));
        return list.stream().map(m -> message(m, ws)).toList();
    }

    static Instant now() { return Instant.now(); }
}
