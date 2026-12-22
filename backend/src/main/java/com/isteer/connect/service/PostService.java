package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.*;
import com.isteer.connect.domain.Enums.*;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class PostService {
    private final PostRepo posts;
    private final ReactionRepo reactions;
    private final RsvpRepo rsvps;
    private final ReportRepo reports;
    private final UserRepo users;
    private final MemberRepo members;
    private final CommunityService communities;
    private final PostAssembler assembler;
    private final Notifier notifier;
    private final Realtime realtime;

    public Post require(Long id) {
        return posts.findById(id).filter(p -> p.getDeletedAt() == null).orElseThrow(() -> ApiException.notFound("This post was removed."));
    }

    /** A post the caller may see: published (or theirs/admin if scheduled) and in a community they can read. */
    public Post requireVisible(Long id, Long me, boolean admin) {
        Post p = require(id);
        communities.requireAccess(p.getCommunity().getId(), me, admin);
        if (!p.isPublished() && !admin && (p.getAuthor() == null || !p.getAuthor().getId().equals(me))) throw ApiException.notFound("Post not found.");
        return p;
    }

    @Transactional
    public List<Dto.PostDto> list(Long communityId, Long me, boolean admin, Long before) {
        communities.requireAccess(communityId, me, admin);
        communities.markPostsSeen(communityId, me);
        return assembler.many(posts.forCommunity(communityId, before == null ? Long.MAX_VALUE : before, PageRequest.of(0, 25)), me);
    }

    @Transactional(readOnly = true)
    public List<Dto.PostDto> feed(Long me, Long before) {
        Set<Long> ids = new HashSet<>();
        members.findByUserId(me).stream().filter(CommunityMember::isApproved)
                .filter(m -> m.getCommunity().getStatus() == CommunityStatus.ACTIVE && !m.getCommunity().isHidden()).forEach(m -> ids.add(m.getCommunity().getId()));
        ids.add(communities.global().getId());
        return assembler.many(posts.feed(ids, before == null ? Long.MAX_VALUE : before, PageRequest.of(0, 25)), me);
    }

    @Transactional
    public Dto.PostDto create(Long communityId, Long me, boolean admin, Dto.CreatePostReq r) {
        Community c = communities.requireAccess(communityId, me, admin);
        if (c.isGlobal() && !admin) throw ApiException.forbidden("Only admins can post to iSteer Global.");
        User author = users.findById(me).orElseThrow();
        if (author.getStatus() == UserStatus.ALUMNI && c.getType() != CommunityType.ALUMNI) throw ApiException.forbidden("Alumni can post in iSteer Alumni.");
        boolean hasContent = (r.body() != null && !r.body().isBlank()) || (r.title() != null && !r.title().isBlank()) || (r.media() != null && !r.media().isEmpty());
        if (!hasContent) throw ApiException.badRequest("Write something or add a photo, video or file.");

        Post p = new Post();
        p.setCommunity(c);
        p.setAuthor(author);
        PostKind kind = r.kind() == null ? PostKind.TEXT : r.kind();
        if (c.isGlobal()) kind = PostKind.ANNOUNCEMENT;
        else if (kind == PostKind.ANNOUNCEMENT || kind == PostKind.CELEBRATION) kind = PostKind.TEXT;
        p.setKind(kind);
        p.setTitle(AuthService.blankToNull(r.title()));
        p.setBody(r.body() == null ? null : r.body().strip());
        p.setMedia(Views.toItems(r.media()));
        if (kind == PostKind.EVENT) {
            if (r.eventAt() == null) throw ApiException.badRequest("Pick a date and time for the event.");
            p.setEventAt(r.eventAt());
            p.setEventPlace(AuthService.blankToNull(r.eventPlace()));
        }
        if (r.publishAt() != null && r.publishAt().isAfter(Instant.now().plusSeconds(30))) {
            if (!admin) throw ApiException.forbidden("Only admins can schedule posts.");
            p.setPublished(false);
            p.setPublishAt(r.publishAt());
        } else {
            p.setPublished(true);
            p.setPublishedAt(Instant.now());
        }
        posts.save(p);
        if (p.isPublished()) announce(p);
        return assembler.one(p, me);
    }

    /** Tells the community (live + push) about a newly published post. */
    @Transactional
    public void announce(Post p) {
        Community c = p.getCommunity();
        realtime.toCommunity(c.getId(), Map.of("type", "post", "postId", p.getId()));
        String who = p.getAuthor() == null ? "iSteer" : p.getAuthor().getFullName();
        String text = p.getTitle() != null ? p.getTitle() : p.getBody() != null ? p.getBody() : p.getMedia().isEmpty() ? "" : "Shared " + mediaWord(p.getMedia());
        Long authorId = p.getAuthor() == null ? null : p.getAuthor().getId();
        String link = c.isGlobal() ? "/c/global" : "/c/" + c.getSlug();
        if (c.isGlobal()) {
            notifier.notify(communities.audience(c, true), p.getAuthor(), p.getKind() == PostKind.CELEBRATION ? "CELEBRATION" : "ANNOUNCEMENT",
                    p.getTitle() != null ? p.getTitle() : "New announcement", p.getTitle() != null ? p.getBody() : text, link);
        } else {
            notifier.pushOnly(communities.audience(c, false), authorId, c.getName() + " · " + who, text, link, "post-" + c.getId());
        }
        Set<Long> mentioned = new HashSet<>(notifier.mentioned(p.getBody()));
        if (!mentioned.isEmpty() && !c.isGlobal()) {
            mentioned.retainAll(new HashSet<>(communities.audience(c, true)));
            notifier.notify(mentioned, p.getAuthor(), "MENTION", who + " mentioned you in " + c.getName(), text, link);
        }
    }

    private static String mediaWord(List<MediaItem> m) {
        boolean video = m.stream().anyMatch(x -> x.getMediaType() == MediaType.VIDEO);
        boolean image = m.stream().anyMatch(x -> x.getMediaType() == MediaType.IMAGE);
        return video ? "a video" : image ? (m.size() > 1 ? m.size() + " photos" : "a photo") : "a file";
    }

    @Transactional
    public Dto.PostDto react(Long postId, Long me, boolean admin, ReactionType type) {
        Post p = requireVisible(postId, me, admin);
        Optional<PostReaction> existing = reactions.findByPostIdAndUserId(postId, me);
        if (existing.isPresent() && existing.get().getType() == type) {
            reactions.delete(existing.get());
        } else {
            PostReaction r = existing.orElseGet(PostReaction::new);
            r.setPostId(postId); r.setUserId(me); r.setType(type);
            reactions.save(r);
        }
        reactions.flush();
        return assembler.one(p, me);
    }

    @Transactional
    public Dto.PostDto rsvp(Long postId, Long me, boolean admin, boolean going) {
        Post p = requireVisible(postId, me, admin);
        if (p.getEventAt() == null) throw ApiException.badRequest("This post isn't an event.");
        EventRsvp r = rsvps.findByPostIdAndUserId(postId, me).orElseGet(EventRsvp::new);
        r.setPostId(postId); r.setUserId(me); r.setGoing(going); r.setUpdatedAt(Instant.now());
        rsvps.saveAndFlush(r);
        return assembler.one(p, me);
    }

    @Transactional
    public Dto.PostDto pin(Long postId, Long me, boolean admin, boolean pinned) {
        Post p = requireVisible(postId, me, admin);
        if (!communities.canModerate(p.getCommunity(), me, admin)) throw ApiException.forbidden("Only the community creator or an admin can pin posts.");
        p.setPinned(pinned);
        realtime.toCommunity(p.getCommunity().getId(), Map.of("type", "post_updated", "postId", p.getId()));
        return assembler.one(p, me);
    }

    @Transactional
    public void delete(Long postId, Long me, boolean admin) {
        Post p = require(postId);
        boolean mine = p.getAuthor() != null && p.getAuthor().getId().equals(me);
        if (!mine && !communities.canModerate(p.getCommunity(), me, admin)) throw ApiException.forbidden("You can only delete your own posts.");
        p.setDeletedAt(Instant.now());
        realtime.toCommunity(p.getCommunity().getId(), Map.of("type", "post_updated", "postId", p.getId()));
    }

    @Transactional
    public void report(Long postId, Long me, boolean admin, String reason) {
        Post p = requireVisible(postId, me, admin);
        Report r = new Report();
        r.setPost(p); r.setReporter(users.findById(me).orElseThrow()); r.setReason(reason.trim());
        reports.save(r);
        notifier.notify(communities.adminIds(), null, "REPORT", "A post was reported", reason, "/admin/reports");
    }

    /** Called every minute by the scheduler. */
    @Transactional
    public int publishDue() {
        List<Post> due = posts.due(Instant.now());
        for (Post p : due) {
            p.setPublished(true);
            p.setPublishedAt(Instant.now());
            announce(p);
        }
        return due.size();
    }

    @Transactional(readOnly = true)
    public List<Dto.PostDto> scheduled(Long me) { return assembler.many(posts.scheduled(), me); }
}
