package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.Enums;
import com.isteer.connect.domain.User;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepo users;
    private final MemberRepo members;
    private final StoryRepo stories;
    private final PostRepo posts;
    private final Views views;

    public User require(Long id) { return users.findById(id).orElseThrow(() -> ApiException.unauthorized("Please sign in again.")); }

    public User byUsername(String username) {
        return users.findByUsernameIgnoreCase(username).filter(u -> u.getStatus() != Enums.UserStatus.DEACTIVATED)
                .orElseThrow(() -> ApiException.notFound("We couldn't find that person."));
    }

    @Transactional
    public Dto.MeDto me(Long id) {
        User u = require(id);
        if (u.getStatus() == Enums.UserStatus.DEACTIVATED) throw ApiException.unauthorized("This account has been deactivated.");
        u.setLastSeenAt(Instant.now());
        return views.me(u);
    }

    @Transactional
    public Dto.MeDto update(Long id, Dto.UpdateMeReq r) {
        User u = require(id);
        u.setFullName(r.fullName().trim());
        u.setDesignation(AuthService.blankToNull(r.designation()));
        u.setTeam(AuthService.blankToNull(r.team()));
        u.setBio(AuthService.blankToNull(r.bio()));
        u.setBirthday(r.birthday());
        return views.me(u);
    }

    @Transactional
    public Dto.MeDto avatar(Long id, String url) {
        User u = require(id);
        u.setAvatarUrl(url);
        return views.me(u);
    }

    @Transactional(readOnly = true)
    public List<Dto.UserSummary> search(String q, int limit) {
        return views.users(users.search(q == null ? "" : q.trim(), PageRequest.of(0, Math.min(Math.max(limit, 1), 100))));
    }

    /** iSteer admins people can message for help ("Contact admin"). */
    @Transactional(readOnly = true)
    public List<Dto.UserSummary> admins() {
        return views.users(users.findByRoleAndStatus(Enums.Role.ADMIN, Enums.UserStatus.ACTIVE).stream()
                .sorted(Comparator.comparing(User::getFullName)).toList());
    }

    @Transactional(readOnly = true)
    public Dto.Profile profile(String username) {
        User u = byUsername(username);
        Instant now = Instant.now();
        var mine = members.findByUserId(u.getId()).stream()
                .filter(m -> m.isApproved() && m.getCommunity().getStatus() == Enums.CommunityStatus.ACTIVE && !m.getCommunity().isGlobal() && !m.getCommunity().isHidden())
                .map(m -> views.ref(m.getCommunity())).sorted(Comparator.comparing(Dto.CommunityRef::name)).toList();
        var counts = new Dto.Counts(mine.size(), stories.countByAuthorIdAndDeletedAtIsNullAndExpiresAtBefore(u.getId(), now),
                posts.countByAuthorIdAndDeletedAtIsNull(u.getId()));
        Dto.UserSummary s = views.user(u);
        return new Dto.Profile(u.getId(), u.getUsername(), u.getFullName(), u.getDesignation(), u.getTeam(), u.getBio(), u.getAvatarUrl(),
                u.getJoinedOn(), u.isFounder(), s.stone(), s.hasActiveStory(), counts, mine);
    }
}
