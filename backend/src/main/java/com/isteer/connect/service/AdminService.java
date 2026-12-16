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

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminService {
    private final UserRepo users;
    private final CommunityRepo communities;
    private final MemberRepo members;
    private final PostRepo posts;
    private final ReportRepo reports;
    private final RefreshTokenRepo refreshTokens;
    private final CommunityService communityService;
    private final PostAssembler assembler;
    private final Views views;
    private final Tenure tenure;

    @Transactional(readOnly = true)
    public Dto.AdminOverview overview() {
        return new Dto.AdminOverview(users.countByStatus(UserStatus.ACTIVE), communities.countByStatus(CommunityStatus.PENDING),
                members.pendingRequests().size(), communities.countByStatus(CommunityStatus.ACTIVE), reports.countByStatus(ReportStatus.OPEN),
                posts.countByCreatedAtAfterAndDeletedAtIsNull(Instant.now().minus(Duration.ofDays(7))), posts.countByPublishedFalseAndDeletedAtIsNull());
    }

    @Transactional(readOnly = true)
    public List<Dto.AdminUser> users(String q) {
        return users.adminSearch(q == null ? "" : q.trim(), PageRequest.of(0, 200)).stream().map(this::adminUser).toList();
    }

    @Transactional
    public Dto.AdminUser update(Long id, Long adminId, Dto.AdminUserUpdate r) {
        User u = users.findById(id).orElseThrow(() -> ApiException.notFound("User not found."));
        if (r.joinedOn() != null && r.joinedOn().isAfter(tenure.today())) throw ApiException.badRequest("Joining date can't be in the future.");
        u.setJoinedOn(r.joinedOn());
        if (r.founder() != null) u.setFounder(r.founder());
        if (r.designation() != null) u.setDesignation(AuthService.blankToNull(r.designation()));
        if (r.team() != null) u.setTeam(AuthService.blankToNull(r.team()));
        if (r.role() != null) {
            if (id.equals(adminId) && r.role() != Role.ADMIN) throw ApiException.badRequest("You can't remove your own admin access.");
            u.setRole(r.role());
        }
        if (r.status() != null && r.status() != u.getStatus()) {
            if (id.equals(adminId)) throw ApiException.badRequest("You can't change your own status.");
            u.setStatus(r.status());
            if (r.status() == UserStatus.DEACTIVATED) refreshTokens.revokeAll(u.getId(), Instant.now());
            communityService.onStatusChanged(u);
        }
        return adminUser(u);
    }

    @Transactional(readOnly = true)
    public List<Dto.ReportDto> reports(Long me) {
        return reports.open().stream().map(r -> new Dto.ReportDto(r.getId(), r.getReason(), views.user(r.getReporter()),
                assembler.one(r.getPost(), me), r.getCreatedAt())).toList();
    }

    @Transactional
    public void resolve(Long id, Long adminId, String action) {
        Report r = reports.findById(id).orElseThrow(() -> ApiException.notFound("Report not found."));
        r.setStatus(ReportStatus.RESOLVED);
        r.setAction(action);
        r.setResolvedAt(Instant.now());
        r.setResolvedBy(users.getReferenceById(adminId));
        if ("DELETE".equals(action)) r.getPost().setDeletedAt(Instant.now());
    }

    private Dto.AdminUser adminUser(User u) {
        return new Dto.AdminUser(u.getId(), u.getEmail(), u.getUsername(), u.getFullName(), u.getDesignation(), u.getTeam(), u.getAvatarUrl(),
                u.getJoinedOn(), u.isFounder(), tenure.stone(u.getJoinedOn()), u.getRole(), u.getStatus(), u.getCreatedAt());
    }
}
