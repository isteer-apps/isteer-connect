package com.isteer.connect.security;

import com.isteer.connect.common.ApiException;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Simple sliding-window limiter for login and OTP endpoints (per key, in memory). */
@Component
public class LoginThrottle {
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public void check(String key, int max, int windowSeconds) {
        long now = Instant.now().getEpochSecond();
        Deque<Long> q = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst() < now - windowSeconds) q.pollFirst();
            if (q.size() >= max) throw ApiException.tooMany("Too many attempts. Please wait a few minutes and try again.");
            q.addLast(now);
        }
        if (hits.size() > 50_000) hits.clear();
    }
}
