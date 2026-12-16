package com.isteer.connect.service;

import com.isteer.connect.domain.Notification;
import com.isteer.connect.domain.User;
import com.isteer.connect.repo.NotificationRepo;
import com.isteer.connect.repo.UserRepo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** In-app notification + live badge update + phone/browser push, in one call. */
@Service
@RequiredArgsConstructor
public class Notifier {
    private static final Pattern MENTION = Pattern.compile("(?<![\\w.])@([a-zA-Z0-9._]{3,30})");
    private final NotificationRepo repo;
    private final UserRepo users;
    private final Realtime realtime;
    private final PushSender push;

    @Transactional
    public void notify(Collection<Long> userIds, User actor, String type, String title, String body, String link) {
        Set<Long> ids = new LinkedHashSet<>(userIds);
        if (actor != null) ids.remove(actor.getId());
        if (ids.isEmpty()) return;
        List<Notification> list = new ArrayList<>();
        for (Long id : ids) {
            Notification n = new Notification();
            n.setUserId(id); n.setActor(actor); n.setType(type);
            n.setTitle(cut(title, 160)); n.setBody(body == null ? null : cut(body, 300)); n.setLink(link);
            list.add(n);
        }
        repo.saveAll(list);
        for (Long id : ids) realtime.toUser(id, Map.of("type", "notification"));
        Realtime.afterCommit(() -> push.send(ids, title, body, link, type + ":" + link));
    }

    /** Push only (no notification row), e.g. for new community posts and chat. */
    public void pushOnly(Collection<Long> userIds, Long exceptUserId, String title, String body, String link, String tag) {
        Set<Long> ids = new LinkedHashSet<>(userIds);
        if (exceptUserId != null) ids.remove(exceptUserId);
        if (ids.isEmpty()) return;
        Realtime.afterCommit(() -> push.send(ids, title, body, link, tag));
    }

    /** Users mentioned with @username in a text. */
    public Set<Long> mentioned(String text) {
        if (text == null || !text.contains("@")) return Set.of();
        Set<Long> out = new HashSet<>();
        Matcher m = MENTION.matcher(text);
        while (m.find()) users.findByUsernameIgnoreCase(m.group(1).replaceAll("\\.$", "")).ifPresent(u -> out.add(u.getId()));
        return out;
    }

    static String cut(String s, int n) { return s.length() > n ? s.substring(0, n - 1) + "…" : s; }
}
