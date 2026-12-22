package com.isteer.connect.web;

import com.isteer.connect.security.AuthUser;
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
@RequestMapping("/api")
public class CommunityController {
    private final CommunityService communities;
    private final PostService posts;
    private final MessageService messages;

    @GetMapping("/communities")
    public List<Dto.CommunitySummary> list(@RequestParam(defaultValue = "false") boolean mine) { AuthUser u = Me.get(); return communities.list(u.id(), mine, u.admin()); }

    @PostMapping("/communities/{id}/leave")
    public ResponseEntity<Void> leave(@PathVariable Long id) { communities.leave(id, Me.id()); return ResponseEntity.noContent().build(); }

    @PatchMapping("/communities/{id}/members/{userId}")
    public List<Dto.MemberDto> setRole(@PathVariable Long id, @PathVariable Long userId, @Valid @RequestBody Dto.RoleReq r) {
        AuthUser u = Me.get();
        return communities.setRole(id, userId, r.role(), u.id(), u.admin());
    }

    @DeleteMapping("/communities/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(@PathVariable Long id, @PathVariable Long userId) {
        AuthUser u = Me.get();
        communities.removeMember(id, userId, u.id(), u.admin());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/communities/{id}/requests")
    public List<Dto.JoinRequest> requests(@PathVariable Long id) { AuthUser u = Me.get(); return communities.requestsFor(id, u.id(), u.admin()); }

    @PostMapping("/communities/{id}/requests/{userId}/{decision}")
    public ResponseEntity<Void> decide(@PathVariable Long id, @PathVariable Long userId, @PathVariable String decision) {
        if (!decision.equals("approve") && !decision.equals("reject")) return ResponseEntity.notFound().build();
        AuthUser u = Me.get();
        communities.decideJoinAsManager(id, userId, u.id(), u.admin(), decision.equals("approve"));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/communities/by-slug/{slug}")
    public Dto.CommunityDetail detail(@PathVariable String slug) { AuthUser u = Me.get(); return communities.detail(slug, u.id(), u.admin()); }

    @PostMapping("/communities")
    public Dto.CommunitySummary create(@Valid @RequestBody Dto.CreateCommunityReq r) { return communities.create(Me.id(), r); }

    @PostMapping("/communities/{id}/join")
    public Dto.CommunityDetail join(@PathVariable Long id) { AuthUser u = Me.get(); return communities.join(id, u.id(), u.admin()); }

    @GetMapping("/communities/{id}/members")
    public List<Dto.MemberDto> members(@PathVariable Long id) { return communities.members(id); }

    @PostMapping("/communities/{id}/members")
    public ResponseEntity<Void> addMembers(@PathVariable Long id, @Valid @RequestBody Dto.UserIdsReq r) {
        communities.addMembers(id, Me.id(), r.userIds());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/communities/{id}/mute")
    public Dto.CommunityDetail mute(@PathVariable Long id, @RequestBody Dto.MuteReq r) { AuthUser u = Me.get(); return communities.mute(id, u.id(), r.muted(), u.admin()); }

    @PostMapping("/communities/{id}/read")
    public ResponseEntity<Void> read(@PathVariable Long id) { communities.markMessagesRead(id, Me.id()); return ResponseEntity.noContent().build(); }

    @GetMapping("/communities/{id}/posts")
    public List<Dto.PostDto> posts(@PathVariable Long id, @RequestParam(required = false) Long before) { AuthUser u = Me.get(); return posts.list(id, u.id(), u.admin(), before); }

    @PostMapping("/communities/{id}/posts")
    public Dto.PostDto createPost(@PathVariable Long id, @Valid @RequestBody Dto.CreatePostReq r) { AuthUser u = Me.get(); return posts.create(id, u.id(), u.admin(), r); }

    @GetMapping("/communities/{id}/messages")
    public List<Dto.MessageDto> messages(@PathVariable Long id, @RequestParam(required = false) Long before) { AuthUser u = Me.get(); return messages.chat(id, u.id(), u.admin(), before); }

    @PostMapping("/communities/{id}/messages")
    public Dto.MessageDto send(@PathVariable Long id, @Valid @RequestBody Dto.SendReq r) { AuthUser u = Me.get(); return messages.send(id, u.id(), u.admin(), r); }

    @GetMapping("/communities/{id}/threads")
    public List<Dto.ThreadSummary> threads(@PathVariable Long id, @RequestParam(defaultValue = "5") int limit) { AuthUser u = Me.get(); return messages.threads(id, u.id(), u.admin(), limit); }
}
