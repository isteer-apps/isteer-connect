package com.isteer.connect.web;

import com.isteer.connect.domain.PushSubscription;
import com.isteer.connect.repo.NotificationRepo;
import com.isteer.connect.repo.PushSubscriptionRepo;
import com.isteer.connect.security.Me;
import com.isteer.connect.service.DmService;
import com.isteer.connect.service.Views;
import com.isteer.connect.web.dto.Dto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class InboxController {
    private final NotificationRepo notifications;
    private final PushSubscriptionRepo pushSubs;
    private final DmService dms;
    private final com.isteer.connect.service.MessageService chatService;
    private final Views views;

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public List<Dto.NotificationDto> list() {
        return notifications.recent(Me.id(), PageRequest.of(0, 60)).stream().map(n -> new Dto.NotificationDto(n.getId(), n.getType(), n.getTitle(),
                n.getBody(), n.getLink(), n.getActor() == null ? null : views.user(n.getActor(), Set.of()), n.getReadAt() != null, n.getCreatedAt())).toList();
    }

    @GetMapping("/notifications/unread")
    public Dto.Unread unread() {
        Long me = Me.id();
        dms.markDelivered(me); // the app is open, so waiting messages count as delivered
        return new Dto.Unread(notifications.countByUserIdAndReadAtIsNull(me), dms.unread(me), chatService.unreadChats(me));
    }

    @GetMapping("/inbox/communities")
    public List<Dto.CommunityChat> communityChats() { return chatService.inbox(Me.id()); }

    @PostMapping("/dm/{username}/read")
    public ResponseEntity<Void> read(@PathVariable String username) { dms.markRead(username, Me.id()); return ResponseEntity.noContent().build(); }

    @PostMapping("/dm/messages/{id}/like")
    public Dto.DmDto like(@PathVariable Long id) { return dms.like(id, Me.id(), true); }

    @DeleteMapping("/dm/messages/{id}/like")
    public Dto.DmDto unlike(@PathVariable Long id) { return dms.like(id, Me.id(), false); }

    @PostMapping("/notifications/read-all")
    @Transactional
    public ResponseEntity<Void> readAll() { notifications.markAllRead(Me.id(), Instant.now()); return ResponseEntity.noContent().build(); }

    @PostMapping("/push/subscriptions")
    @Transactional
    public ResponseEntity<Void> subscribe(@Valid @RequestBody Dto.PushSubReq r) {
        PushSubscription s = pushSubs.findByEndpoint(r.endpoint()).orElseGet(PushSubscription::new);
        s.setUserId(Me.id()); s.setEndpoint(r.endpoint()); s.setP256dh(r.p256dh()); s.setAuth(r.auth());
        s.setApp(r.app() == null ? "CONNECT" : r.app());
        s.setUserAgent(r.userAgent() == null ? null : r.userAgent().substring(0, Math.min(300, r.userAgent().length())));
        pushSubs.save(s);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/push/subscriptions")
    @Transactional
    public ResponseEntity<Void> unsubscribe(@Valid @RequestBody Dto.PushUnsubReq r) {
        pushSubs.findByEndpoint(r.endpoint()).filter(s -> s.getUserId().equals(Me.id())).ifPresent(pushSubs::delete);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/dm")
    public List<Dto.Conversation> conversations() { return dms.conversations(Me.id()); }

    @GetMapping("/dm/{username}")
    public Dto.ConversationDetail conversation(@PathVariable String username) { return dms.with(username, Me.id()); }

    @PostMapping("/dm/{username}")
    public Dto.DmDto send(@PathVariable String username, @Valid @RequestBody Dto.SendReq r) { return dms.send(Me.id(), username, r, null); }
}
