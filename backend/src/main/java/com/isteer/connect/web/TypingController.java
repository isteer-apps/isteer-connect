package com.isteer.connect.web;

import com.isteer.connect.security.AuthUser;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.service.Realtime;
import com.isteer.connect.service.Views;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.util.Map;
import java.util.Set;

/** "Someone is typing…" relayed over WebSocket. Membership is checked by StompAuthInterceptor. */
@Controller
@RequiredArgsConstructor
public class TypingController {
    private final UserRepo users;
    private final Views views;
    private final Realtime realtime;

    @MessageMapping("/community.{id}.typing")
    @Transactional(readOnly = true)
    public void typing(@DestinationVariable Long id, Principal principal) {
        if (!(principal instanceof AuthUser u)) return;
        users.findById(u.id()).ifPresent(user -> realtime.toCommunity(id, Map.of("type", "typing", "user", views.user(user, Set.of()))));
    }
}
