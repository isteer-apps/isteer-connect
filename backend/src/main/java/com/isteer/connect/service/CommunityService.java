package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.common.Slugs;
import com.isteer.connect.domain.*;
import com.isteer.connect.domain.Enums.*;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CommunityService {
    private final CommunityRepo communities;
    private final MemberRepo members;
    private final UserRepo users;
    private final PostRepo posts;
    private final MessageRepo messages;
    private final Views views;
    private final Notifier notifier;
    private final StoryService stories;

    public CommunityService(CommunityRepo communities, MemberRepo members, UserRepo users, PostRepo posts, MessageRepo messages,
                            Views views, Notifier notifier, @Lazy StoryService stories) {
        this.communities = communities; this.members = members; this.users = users; this.posts = posts;
        this.messages = messages; this.views = views; this.notifier = notifier; this.stories = stories;
    }

    // ---------- access ----------
    public Community require(Long id) { return communities.findById(id).orElseThrow(() -> ApiException.notFound("Community not found.")); }

    public Community bySlug(String slug) { return communities.findBySlug(slug).orElseThrow(() -> ApiException.notFound("Community not found.")); }

    public Community global() { return communities.findFirstByType(CommunityType.GLOBAL).orElseThrow(); }

    public Optional<CommunityMember> membership(Long communityId, Long userId) { return members.findByCommunityIdAndUserId(communityId, userId); }

    /** Throws unless the user can read posts/messages here. Everyone can read Global. */
    public Community requireAccess(Long communityId, Long userId, boolean admin) {
        Community c = require(communityId);
        if (c.getStatus() != CommunityStatus.ACTIVE && !admin) throw ApiException.forbidden("This community isn't live yet.");
        if (c.isGlobal() || admin) return c;
        boolean ok = membership(communityId, userId).map(CommunityMember::isApproved).orElse(false);
        if (!ok) throw ApiException.forbidden("Only approved members can see this. Ask to join first.");
        return c;
    }

    public boolean canModerate(Community c, Long userId, boolean admin) {
        if (admin) return true;
        return membership(c.getId(), userId).map(m -> m.isApproved() && m.getRole() != MemberRole.MEMBER).orElse(false);
    }

    /** Ids of everyone who should hear about activity in a community (all active users for Global). */
    public List<Long> audience(Community c, boolean includeMuted) {
        if (c.isGlobal()) return users.activeIds();
        return includeMuted ? members.memberIds(c.getId()) : members.unmutedMemberIds(c.getId());
    }

    // ---------- listing ----------
    @Transactional(readOnly = true)
    public List<Dto.CommunitySummary> list(Long userId, boolean mineOnly) {
        Map<Long, Long> counts = members.approvedCounts().stream().collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
        Map<Long, CommunityMember> mine = members.findByUserId(userId).stream().collect(Collectors.toMap(m -> m.getCommunity().getId(), m -> m));
        Map<Long, Long> fresh = posts.newPostCounts(userId).stream().collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
        long everyone = users.countByStatus(UserStatus.ACTIVE);

        List<Community> list = new ArrayList<>(communities.findByStatusOrderByName(CommunityStatus.ACTIVE));
        list.addAll(communities.findByCreatedByIdAndStatus(userId, CommunityStatus.PENDING));
        List<Dto.CommunitySummary> out = new ArrayList<>();
        for (Community c : list) {
            CommunityMember m = mine.get(c.getId());
            if (mineOnly && !c.isGlobal() && (m == null || !m.isApproved())) continue;
            out.add(summary(c, c.isGlobal() ? everyone : counts.getOrDefault(c.getId(), 0L), c.isGlobal() ? MemberStatus.APPROVED : m == null ? null : m.getStatus(),
                    m == null ? null : m.getRole(), fresh.getOrDefault(c.getId(), 0L)));
        }
        out.sort(Comparator.comparing((Dto.CommunitySummary s) -> s.type() != CommunityType.GLOBAL).thenComparing(Dto.CommunitySummary::name, String.CASE_INSENSITIVE_ORDER));
        return out;
    }

    Dto.CommunitySummary summary(Community c, long memberCount, MemberStatus myStatus, MemberRole myRole, long newPosts) {
        return new Dto.CommunitySummary(c.getId(), c.getSlug(), c.getName(), c.getDescription(), c.getColor(), c.getIconUrl(), c.getType(),
                c.getStatus(), memberCount, myStatus, myRole, newPosts);
    }

    @Transactional(readOnly = true)
    public Dto.CommunityDetail detail(String slug, Long userId, boolean admin) {
        Community c = bySlug(slug);
        Optional<CommunityMember> m = membership(c.getId(), userId);
        boolean creator = c.getCreatedBy() != null && c.getCreatedBy().getId().equals(userId);
        if (c.getStatus() != CommunityStatus.ACTIVE && !admin && !creator) throw ApiException.notFound("Community not found.");
        long count = c.isGlobal() ? users.countByStatus(UserStatus.ACTIVE) : members.countByCommunityIdAndStatus(c.getId(), MemberStatus.APPROVED);
        List<User> preview = c.isGlobal() ? List.of() : members.recent(c.getId(), PageRequest.of(0, 5)).stream().map(CommunityMember::getUser).toList();
        MemberStatus st = c.isGlobal() ? MemberStatus.APPROVED : m.map(CommunityMember::getStatus).orElse(null);
        long unread = m.filter(CommunityMember::isApproved).map(x -> messages.unread(c.getId(), x.getLastReadMessagesAt() == null ? java.time.Instant.EPOCH : x.getLastReadMessagesAt(), userId)).orElse(0L);
        return new Dto.CommunityDetail(c.getId(), c.getSlug(), c.getName(), c.getDescription(), c.getColor(), c.getIconUrl(), c.getType(),
                c.getStatus(), count, st, m.map(CommunityMember::getRole).orElse(null), m.map(CommunityMember::isMuted).orElse(false), unread,
                views.users(preview), c.isGlobal() ? List.of() : stories.communityGroups(c.getId(), userId));
    }

    @Transactional(readOnly = true)
    public List<Dto.MemberDto> members(Long communityId) {
        Community c = require(communityId);
        if (c.isGlobal()) return List.of();
        List<CommunityMember> list = members.approvedWithUsers(communityId);
        Set<Long> ws = views.activeStoryAuthors(list.stream().map(x -> x.getUser().getId()).toList());
        return list.stream().map(x -> new Dto.MemberDto(views.user(x.getUser(), ws), x.getRole())).toList();
    }

    // ---------- create / join ----------
    @Transactional
    public Dto.CommunitySummary create(Long userId, Dto.CreateCommunityReq r) {
        User me = users.findById(userId).orElseThrow();
        if (me.getStatus() != UserStatus.ACTIVE) throw ApiException.forbidden("Only current employees can create communities.");
        String name = r.name().trim();
        if (communities.existsByNameIgnoreCaseAndStatusNot(name, CommunityStatus.REJECTED)) throw ApiException.conflict("A community with that name already exists.");
        Community c = new Community();
        c.setName(name);
        c.setSlug(uniqueSlug(name));
        c.setDescription(AuthService.blankToNull(r.description()));
        if (r.color() != null) c.setColor(r.color());
        c.setIconUrl(AuthService.blankToNull(r.iconUrl()));
        c.setCreatedBy(me);
        c.setStatus(CommunityStatus.PENDING);
        communities.save(c);

        addMember(c, me, MemberRole.OWNER, MemberStatus.PENDING, me);
        if (r.memberIds() != null) {
            for (Long id : new LinkedHashSet<>(r.memberIds())) {
                if (id.equals(userId)) continue;
                users.findById(id).filter(u -> u.getStatus() == UserStatus.ACTIVE).ifPresent(u -> addMember(c, u, MemberRole.MEMBER, MemberStatus.PENDING, me));
            }
        }
        notifier.notify(adminIds(), me, "COMMUNITY_REQUEST", me.getFullName() + " wants to start " + name, c.getDescription(), "/admin/approvals");
        return summary(c, 0, MemberStatus.PENDING, MemberRole.OWNER, 0);
    }

    @Transactional
    public Dto.CommunityDetail join(Long communityId, Long userId, boolean admin) {
        Community c = require(communityId);
        if (c.getStatus() != CommunityStatus.ACTIVE || c.isGlobal()) throw ApiException.badRequest("You can't join this community.");
        User me = users.findById(userId).orElseThrow();
        if (c.getType() == CommunityType.ALUMNI && me.getStatus() != UserStatus.ALUMNI && !admin)
            throw ApiException.forbidden("iSteer Alumni is for people who have moved on from iSteer.");
        if (membership(communityId, userId).isEmpty()) {
            addMember(c, me, MemberRole.MEMBER, MemberStatus.PENDING, null);
            notifier.notify(adminIds(), me, "JOIN_REQUEST", me.getFullName() + " asked to join " + c.getName(), null, "/admin/approvals");
        }
        return detail(c.getSlug(), userId, admin);
    }

    @Transactional
    public void addMembers(Long communityId, Long byUserId, List<Long> userIds) {
        Community c = require(communityId);
        if (c.isGlobal()) throw ApiException.badRequest("Everyone is already in Global.");
        CommunityMember mine = membership(communityId, byUserId).filter(CommunityMember::isApproved)
                .orElseThrow(() -> ApiException.forbidden("Only members can add people."));
        User by = mine.getUser();
        int added = 0;
        for (Long id : new LinkedHashSet<>(userIds)) {
            if (membership(communityId, id).isPresent()) continue;
            Optional<User> u = users.findById(id).filter(x -> x.getStatus() == UserStatus.ACTIVE);
            if (u.isEmpty()) continue;
            addMember(c, u.get(), MemberRole.MEMBER, MemberStatus.PENDING, by);
            added++;
        }
        if (added > 0) notifier.notify(adminIds(), by, "JOIN_REQUEST", by.getFullName() + " added " + added + (added == 1 ? " person" : " people") + " to " + c.getName(), "Waiting for your approval", "/admin/approvals");
    }

    @Transactional
    public Dto.CommunityDetail mute(Long communityId, Long userId, boolean muted, boolean admin) {
        CommunityMember m = membership(communityId, userId).orElseThrow(() -> ApiException.badRequest("Join the community first."));
        m.setMuted(muted);
        return detail(m.getCommunity().getSlug(), userId, admin);
    }

    @Transactional
    public void markMessagesRead(Long communityId, Long userId) {
        membership(communityId, userId).ifPresent(m -> m.setLastReadMessagesAt(Instant.now()));
    }

    @Transactional
    public void markPostsSeen(Long communityId, Long userId) {
        membership(communityId, userId).ifPresent(m -> m.setLastSeenPostsAt(Instant.now()));
    }

    // ---------- admin decisions ----------
    @Transactional
    public void approveCommunity(Long id, Long adminId) {
        Community c = require(id);
        if (c.getStatus() != CommunityStatus.PENDING) throw ApiException.badRequest("This request was already handled.");
        User admin = users.findById(adminId).orElseThrow();
        c.setStatus(CommunityStatus.ACTIVE);
        c.setApprovedAt(Instant.now());
        c.setApprovedBy(admin);
        List<Long> joined = new ArrayList<>();
        for (CommunityMember m : members.findByCommunityIdAndStatus(id, MemberStatus.PENDING)) {
            m.setStatus(MemberStatus.APPROVED);
            m.setApprovedAt(Instant.now());
            joined.add(m.getUser().getId());
        }
        Long creator = c.getCreatedBy() == null ? null : c.getCreatedBy().getId();
        if (creator != null) notifier.notify(List.of(creator), admin, "APPROVED", c.getName() + " is live", "Your community was approved.", "/c/" + c.getSlug());
        joined.remove(creator);
        notifier.notify(joined, admin, "APPROVED", "You were added to " + c.getName(), null, "/c/" + c.getSlug());
    }

    @Transactional
    public void rejectCommunity(Long id, Long adminId) {
        Community c = require(id);
        if (c.getStatus() != CommunityStatus.PENDING) throw ApiException.badRequest("This request was already handled.");
        c.setStatus(CommunityStatus.REJECTED);
        c.setSlug(c.getSlug() + "-rejected-" + c.getId());
        members.deleteAll(members.findByCommunityIdAndStatus(id, MemberStatus.PENDING));
        if (c.getCreatedBy() != null)
            notifier.notify(List.of(c.getCreatedBy().getId()), users.findById(adminId).orElse(null), "REJECTED", c.getName() + " wasn't approved", "Talk to an admin if you have questions.", "/communities");
    }

    @Transactional
    public void decideJoin(Long communityId, Long userId, Long adminId, boolean approve) {
        CommunityMember m = membership(communityId, userId).filter(x -> x.getStatus() == MemberStatus.PENDING)
                .orElseThrow(() -> ApiException.badRequest("This request was already handled."));
        Community c = m.getCommunity();
        User admin = users.findById(adminId).orElse(null);
        if (approve) {
            m.setStatus(MemberStatus.APPROVED);
            m.setApprovedAt(Instant.now());
            notifier.notify(List.of(userId), admin, "APPROVED", "You're in " + c.getName(), "Your request to join was approved.", "/c/" + c.getSlug());
        } else {
            members.delete(m);
        }
    }

    @Transactional(readOnly = true)
    public List<Dto.PendingCommunity> pendingCommunities() {
        return communities.findByStatusOrderByCreatedAtAsc(CommunityStatus.PENDING).stream().map(c -> new Dto.PendingCommunity(
                c.getId(), c.getSlug(), c.getName(), c.getDescription(), c.getColor(), c.getIconUrl(), views.user(c.getCreatedBy()),
                members.countByCommunityIdAndStatus(c.getId(), MemberStatus.PENDING), c.getCreatedAt())).toList();
    }

    @Transactional(readOnly = true)
    public List<Dto.JoinRequest> joinRequests() {
        return members.pendingRequests().stream().map(m -> new Dto.JoinRequest(views.user(m.getUser()), views.ref(m.getCommunity()),
                m.getAddedBy() == null ? null : views.user(m.getAddedBy()), m.getRequestedAt())).toList();
    }

    // ---------- lifecycle ----------
    public void onUserCreated(User u) { /* Everyone sees Global without a membership row. */ }

    /** When someone leaves iSteer: drop other memberships and put them in iSteer Alumni. */
    @Transactional
    public void onStatusChanged(User u) {
        if (u.getStatus() != UserStatus.ALUMNI) return;
        Community alumni = communities.findFirstByType(CommunityType.ALUMNI).orElse(null);
        for (CommunityMember m : members.findByUserId(u.getId())) {
            if (alumni == null || !m.getCommunity().getId().equals(alumni.getId())) members.delete(m);
        }
        if (alumni != null && membership(alumni.getId(), u.getId()).isEmpty()) addMember(alumni, u, MemberRole.MEMBER, MemberStatus.APPROVED, null);
    }

    public List<Long> adminIds() {
        return users.findByRoleAndStatus(Role.ADMIN, UserStatus.ACTIVE).stream().map(User::getId).toList();
    }

    CommunityMember addMember(Community c, User u, MemberRole role, MemberStatus status, User by) {
        CommunityMember m = new CommunityMember();
        m.setCommunity(c); m.setUser(u); m.setRole(role); m.setStatus(status); m.setAddedBy(by);
        if (status == MemberStatus.APPROVED) m.setApprovedAt(Instant.now());
        return members.save(m);
    }

    String uniqueSlug(String name) {
        String base = Slugs.of(name), s = base;
        for (int i = 2; communities.existsBySlug(s); i++) s = base + "-" + i;
        return s;
    }
}
