package com.isteer.connect.security;

import java.security.Principal;

/** What we know about the caller from their access token. getName() is the user id (used for STOMP user queues). */
public record AuthUser(Long id, String username, boolean admin) implements Principal {
    @Override public String getName() { return String.valueOf(id); }
}
