package com.isteer.connect.security;

import com.isteer.connect.repo.MemberRepo;
import com.isteer.connect.repo.CommunityRepo;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Authenticates the STOMP CONNECT with the access token and only lets members subscribe to a community topic. */
@Component
@RequiredArgsConstructor
public class StompAuthInterceptor implements ChannelInterceptor {
    private static final Pattern COMMUNITY_TOPIC = Pattern.compile("^/topic/community\\.(\\d+)$");
    private final JwtService jwt;
    private final MemberRepo members;
    private final CommunityRepo communities;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor acc = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (acc == null) return message;
        if (StompCommand.CONNECT.equals(acc.getCommand())) {
            String h = acc.getFirstNativeHeader("Authorization");
            if (h == null || !h.startsWith("Bearer ")) throw new MessagingException("Unauthorized");
            try { acc.setUser(jwt.parseAccess(h.substring(7))); } catch (Exception e) { throw new MessagingException("Unauthorized"); }
        } else if (StompCommand.SUBSCRIBE.equals(acc.getCommand()) || StompCommand.SEND.equals(acc.getCommand())) {
            if (!(acc.getUser() instanceof AuthUser u)) throw new MessagingException("Unauthorized");
            String dest = acc.getDestination();
            if (dest == null) return message;
            Matcher m = COMMUNITY_TOPIC.matcher(dest);
            if (m.matches()) {
                long cid = Long.parseLong(m.group(1));
                boolean global = communities.findById(cid).map(c -> c.isGlobal()).orElse(false);
                boolean ok = global || u.admin() || members.findByCommunityIdAndUserId(cid, u.id()).map(x -> x.isApproved()).orElse(false);
                if (!ok) throw new MessagingException("Forbidden");
            } else if (dest.startsWith("/topic/") ) {
                throw new MessagingException("Forbidden");
            }
        }
        return message;
    }
}
