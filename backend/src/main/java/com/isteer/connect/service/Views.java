package com.isteer.connect.service;

import com.isteer.connect.domain.*;
import com.isteer.connect.repo.StoryRepo;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** Converts entities into API shapes. Batch helpers avoid one query per row. */
@Component
@RequiredArgsConstructor
public class Views {
    private final Tenure tenure;
    private final StoryRepo stories;

    /** Ids of users (from the given set) who currently have a story. */
    public Set<Long> activeStoryAuthors(Collection<Long> userIds) {
        if (userIds.isEmpty()) return Set.of();
        return new HashSet<>(stories.authorsWithActive(userIds, Instant.now()));
    }

    public Dto.UserSummary user(User u) { return u == null ? null : user(u, activeStoryAuthors(List.of(u.getId()))); }

    public Dto.UserSummary user(User u, Set<Long> withStory) {
        if (u == null) return null;
        return new Dto.UserSummary(u.getId(), u.getUsername(), u.getFullName(), u.getDesignation(), u.getTeam(), u.getAvatarUrl(),
                tenure.stone(u.getJoinedOn()), u.isFounder(), withStory.contains(u.getId()));
    }

    public List<Dto.UserSummary> users(Collection<User> list) {
        Set<Long> ws = activeStoryAuthors(list.stream().map(User::getId).collect(Collectors.toSet()));
        return list.stream().map(u -> user(u, ws)).toList();
    }

    public Dto.MeDto me(User u) {
        boolean story = !activeStoryAuthors(List.of(u.getId())).isEmpty();
        return new Dto.MeDto(u.getId(), u.getEmail(), u.getUsername(), u.getFullName(), u.getDesignation(), u.getTeam(), u.getBio(),
                u.getAvatarUrl(), u.getBirthday(), u.getJoinedOn(), u.isFounder(), tenure.stone(u.getJoinedOn()), u.getRole(), u.getStatus(), story);
    }

    public Dto.CommunityRef ref(Community c) {
        return c == null ? null : new Dto.CommunityRef(c.getId(), c.getSlug(), c.getName(), c.getColor(), c.getIconUrl());
    }

    public static List<Dto.Media> media(List<MediaItem> items) {
        return items == null ? List.of() : items.stream().map(m -> new Dto.Media(m.getUrl(), m.getMediaType(), m.getFileName(), m.getSize())).toList();
    }

    public static List<MediaItem> toItems(List<Dto.Media> media) {
        if (media == null) return new ArrayList<>();
        return media.stream().filter(Objects::nonNull)
                .map(m -> new MediaItem(m.url(), m.mediaType(), m.fileName(), m.size())).collect(Collectors.toCollection(ArrayList::new));
    }
}
