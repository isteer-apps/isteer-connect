package com.isteer.connect.web;

import com.isteer.connect.security.Me;
import com.isteer.connect.service.*;
import com.isteer.connect.web.dto.Dto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService admin;
    private final CommunityService communities;
    private final PostService posts;

    @GetMapping("/overview")
    public Dto.AdminOverview overview() { return admin.overview(); }

    @GetMapping("/communities")
    public List<Dto.PendingCommunity> pending() { return communities.pendingCommunities(); }

    /** Every live community, including hidden ones (for hide / delete). */
    @GetMapping("/communities/all")
    public List<Dto.CommunitySummary> all() { return communities.allForAdmin(Me.id()); }

    @PatchMapping("/communities/{id}")
    public ResponseEntity<Void> setHidden(@PathVariable Long id, @RequestBody Dto.HiddenReq r) { communities.setHidden(id, r.hidden()); return ResponseEntity.noContent().build(); }

    @DeleteMapping("/communities/{id}")
    public ResponseEntity<Void> deleteCommunity(@PathVariable Long id) { communities.delete(id); return ResponseEntity.noContent().build(); }

    @PostMapping("/communities/{id}/approve")
    public ResponseEntity<Void> approve(@PathVariable Long id) { communities.approveCommunity(id, Me.id()); return ResponseEntity.noContent().build(); }

    @PostMapping("/communities/{id}/reject")
    public ResponseEntity<Void> reject(@PathVariable Long id) { communities.rejectCommunity(id, Me.id()); return ResponseEntity.noContent().build(); }

    @GetMapping("/join-requests")
    public List<Dto.JoinRequest> joinRequests() { return communities.joinRequests(); }

    @PostMapping("/join-requests/{communityId}/{userId}/approve")
    public ResponseEntity<Void> approveJoin(@PathVariable Long communityId, @PathVariable Long userId) {
        communities.decideJoin(communityId, userId, Me.id(), true); return ResponseEntity.noContent().build();
    }

    @PostMapping("/join-requests/{communityId}/{userId}/reject")
    public ResponseEntity<Void> rejectJoin(@PathVariable Long communityId, @PathVariable Long userId) {
        communities.decideJoin(communityId, userId, Me.id(), false); return ResponseEntity.noContent().build();
    }

    @GetMapping("/users")
    public List<Dto.AdminUser> users(@RequestParam(defaultValue = "") String q) { return admin.users(q); }

    @PatchMapping("/users/{id}")
    public Dto.AdminUser update(@PathVariable Long id, @Valid @RequestBody Dto.AdminUserUpdate r) { return admin.update(id, Me.id(), r); }

    @GetMapping("/scheduled")
    public List<Dto.PostDto> scheduled() { return posts.scheduled(Me.id()); }

    @GetMapping("/reports")
    public List<Dto.ReportDto> reports() { return admin.reports(Me.id()); }

    @PostMapping("/reports/{id}/resolve")
    public ResponseEntity<Void> resolve(@PathVariable Long id, @Valid @RequestBody Dto.ResolveReq r) { admin.resolve(id, Me.id(), r.action()); return ResponseEntity.noContent().build(); }
}
