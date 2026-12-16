package com.isteer.connect.security;

import com.isteer.connect.common.ApiException;
import org.springframework.security.core.context.SecurityContextHolder;

public final class Me {
    private Me() {}

    public static AuthUser get() {
        var a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof AuthUser u)) throw ApiException.unauthorized("Please sign in.");
        return u;
    }

    public static Long id() { return get().id(); }
}
