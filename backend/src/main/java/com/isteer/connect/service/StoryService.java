package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.*;
import com.isteer.connect.domain.Enums.MediaType;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** Stories last 24h, are visible to everyone, and become profile Achievements afterwards. */
@Service
@RequiredArgsConstructor
public class StoryService {
    private final StoryRepo stories;
    private final StoryViewRepo storyViews;
    private final UserRepo users;
    private final MemberRepo members;
    private final CommunityRepo communities;
    private final Views views;
    private final AppProperties props;

    @Transactional(readOnly = true)
    public Dto.StoriesRes all(Long me) {
        List<Story> list = stories.active(Instant.now()).stream()
                .filter(s -> s.getCommunity() == null || !s.getCommunity().isHidden()).toList();
        Ctx ctx = ctx(list, me);
        Map<String, List<Story>> byKey = new LinkedHashMap<>();
        for (Story s : list) {
            String key = s.getCommunity() != null ? "c" + s.getCommunity().getId() : "u" + s.getAuthor().getId();
            byKey.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
        }
        List<Dto.StoryGroup> groups = new ArrayList<>();
        for (var e : byKey.entrySet()) {
            List<Story> ss = e.getValue();
            Story first = ss.get(0);
            List<Dto.StoryDto> dtos = ss.stream().map(s -> dto(s, ctx, me)).toList();
            boolean allSeen = dtos.stream().allMatch(Dto.StoryDto::seen);
            if (e.getKey().startsWith("c")) groups.add(new Dto.StoryGroup(e.getKey(), "COMMUNITY", null, views.ref(first.getCommunity()), dtos, allSeen));
            else groups.add(new Dto.StoryGroup(e.getKey(), "USER", views.user(first.getAuthor(), ctx.withStory), null, dtos, allSeen));
        }
        // mine first, then unseen (newest first), then seen
        groups.sort(Comparator.comparing((Dto.StoryGroup g) -> !(g.user() != null && g.user().id().equals(me)))
                .thenComparing(Dto.StoryGroup::allSeen)
                .thenComparing(g -> g.stories().get(g.stories().size() - 1).createdAt(), Comparator.reverseOrder()));
        return new Dto.StoriesRes(groups);
    }

    /** Stories posted to one community, grouped by person (shown in the community header). */
    @Transactional(readOnly = true)
    public List<Dto.StoryGroup> communityGroups(Long communityId, Long me) {
        List<Story> list = stories.activeByCommunity(communityId, Instant.now());
        Ctx ctx = ctx(list, me);
        Map<Long, List<Story>> by = list.stream().collect(Collectors.groupingBy(s -> s.getAuthor().getId(), LinkedHashMap::new, Collectors.toList()));
        List<Dto.StoryGroup> out = new ArrayList<>();
        by.forEach((uid, ss) -> {
            List<Dto.StoryDto> d = ss.stream().map(s -> dto(s, ctx, me)).toList();
            out.add(new Dto.StoryGroup("cu" + communityId + "-" + uid, "USER", views.user(ss.get(0).getAuthor(), ctx.withStory), null, d, d.stream().allMatch(Dto.StoryDto::seen)));
        });
        return out;
    }

    @Transactional(readOnly = true)
    public Dto.StoryGroup ofUser(String username, Long me) {
        User u = users.findByUsernameIgnoreCase(username).orElseThrow(() -> ApiException.notFound("Not found."));
        List<Story> list = stories.activeByAuthor(u.getId(), Instant.now());
        Ctx ctx = ctx(list, me);
        List<Dto.StoryDto> d = list.stream().map(s -> dto(s, ctx, me)).toList();
        return new Dto.StoryGroup("u" + u.getId(), "USER", views.user(u, ctx.withStory), null, d, d.stream().allMatch(Dto.StoryDto::seen));
    }

    @Transactional(readOnly = true)
    public List<Dto.StoryDto> achievements(String username, Long me) {
        User u = users.findByUsernameIgnoreCase(username).orElseThrow(() -> ApiException.notFound("Not found."));
        List<Story> list = stories.achievements(u.getId(), Instant.now());
        Ctx ctx = ctx(list, me);
        return list.stream().map(s -> dto(s, ctx, me)).toList();
    }

    @Transactional
    public Dto.StoryDto create(Long me, Dto.CreateStoryReq r) {
        User u = users.findById(me).orElseThrow();
        if (r.mediaType() == MediaType.FILE) throw ApiException.badRequest("Stories can be a photo, video or text.");
        if (r.mediaType() == MediaType.TEXT && (r.text() == null || r.text().isBlank())) throw ApiException.badRequest("Type something for your story.");
        if (r.mediaType() != MediaType.TEXT && (r.mediaUrl() == null || r.mediaUrl().isBlank())) throw ApiException.badRequest("Add a photo or video.");
        Story s = new Story();
        s.setAuthor(u);
        if (r.communityId() != null) {
            Community c = communities.findById(r.communityId()).orElseThrow(() -> ApiException.notFound("Community not found."));
            boolean member = members.findByCommunityIdAndUserId(c.getId(), me).map(CommunityMember::isApproved).orElse(false);
            if (!member) throw ApiException.forbidden("Join the community to post to its story.");
            s.setCommunity(c);
        }
        s.setMediaType(r.mediaType());
        s.setMediaUrl(r.mediaType() == MediaType.TEXT ? null : r.mediaUrl());
        s.setText(AuthService.blankToNull(r.text()));
        s.setBgColor(r.mediaType() == MediaType.TEXT ? (r.bgColor() == null ? "#077BB1" : r.bgColor()) : null);
        s.setExpiresAt(Instant.now().plus(Duration.ofHours(props.stories().hours())));
        stories.save(s);
        return dto(s, ctx(List.of(s), me), me);
    }

    @Transactional
    public void view(Long storyId, Long me) {
        Story s = stories.findById(storyId).filter(x -> x.getDeletedAt() == null).orElseThrow(() -> ApiException.notFound("Story not found."));
        if (s.getAuthor().getId().equals(me) || storyViews.existsByStoryIdAndViewerId(storyId, me)) return;
        StoryView v = new StoryView();
        v.setStoryId(storyId);
        v.setViewer(users.getReferenceById(me));
        try { storyViews.saveAndFlush(v); } catch (DataIntegrityViolationException ignored) { /* double tap */ }
    }

    @Transactional(readOnly = true)
    public List<Dto.Viewer> viewers(Long storyId, Long me) {
        Story s = mine(storyId, me);
        List<StoryView> list = storyViews.viewers(s.getId());
        Set<Long> ws = views.activeStoryAuthors(list.stream().map(v -> v.getViewer().getId()).toList());
        return list.stream().map(v -> new Dto.Viewer(views.user(v.getViewer(), ws), v.getViewedAt(), v.isLiked())).toList();
    }

    /** Like or unlike a story. Returns true when it was just liked (so the author can be told once). */
    @Transactional
    public boolean like(Long storyId, Long me, boolean on) {
        Story s = requireActive(storyId);
        if (s.getAuthor().getId().equals(me)) throw ApiException.badRequest("You can't like your own story.");
        StoryView v = storyViews.findByStoryIdAndViewerId(storyId, me).orElseGet(() -> {
            StoryView n = new StoryView();
            n.setStoryId(storyId);
            n.setViewer(users.getReferenceById(me));
            return n;
        });
        boolean changed = v.isLiked() != on;
        v.setLiked(on);
        v.setLikedAt(on ? Instant.now() : null);
        try { storyViews.saveAndFlush(v); } catch (DataIntegrityViolationException e) { return false; }
        return changed && on;
    }

    @Transactional
    public void delete(Long storyId, Long me, boolean admin) {
        Story s = stories.findById(storyId).orElseThrow(() -> ApiException.notFound("Story not found."));
        if (!admin && !s.getAuthor().getId().equals(me)) throw ApiException.forbidden("You can only delete your own stories.");
        s.setDeletedAt(Instant.now());
    }

    @Transactional
    public void deleteForCommunity(Long communityId) { stories.deleteByCommunity(communityId); }

    public Story requireActive(Long id) {
        return stories.findById(id).filter(s -> s.getDeletedAt() == null).orElseThrow(() -> ApiException.notFound("Story not found."));
    }

    private Story mine(Long storyId, Long me) {
        Story s = requireActive(storyId);
        if (!s.getAuthor().getId().equals(me)) throw ApiException.forbidden("Only the author can see who viewed a story.");
        return s;
    }

    private record Ctx(Set<Long> seen, Map<Long, Long> viewCounts, Set<Long> withStory, Set<Long> liked) {}

    private Ctx ctx(List<Story> list, Long me) {
        if (list.isEmpty()) return new Ctx(Set.of(), Map.of(), Set.of(), Set.of());
        List<Long> ids = list.stream().map(Story::getId).toList();
        Set<Long> seen = new HashSet<>(storyViews.seen(me, ids));
        List<Long> mineIds = list.stream().filter(s -> s.getAuthor().getId().equals(me)).map(Story::getId).toList();
        Map<Long, Long> counts = new HashMap<>();
        if (!mineIds.isEmpty()) for (Object[] r : storyViews.counts(mineIds)) counts.put((Long) r[0], (Long) r[1]);
        Set<Long> ws = views.activeStoryAuthors(list.stream().map(s -> s.getAuthor().getId()).collect(Collectors.toSet()));
        return new Ctx(seen, counts, ws, new HashSet<>(storyViews.liked(me, ids)));
    }

    private Dto.StoryDto dto(Story s, Ctx ctx, Long me) {
        boolean mine = s.getAuthor().getId().equals(me);
        return new Dto.StoryDto(s.getId(), views.user(s.getAuthor(), ctx.withStory), views.ref(s.getCommunity()), s.getMediaUrl(), s.getMediaType(),
                s.getText(), s.getBgColor(), s.getCreatedAt(), s.getExpiresAt(), mine || ctx.seen.contains(s.getId()),
                mine ? ctx.viewCounts.getOrDefault(s.getId(), 0L) : null, ctx.liked.contains(s.getId()));
    }
}
