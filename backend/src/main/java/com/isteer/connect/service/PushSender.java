package com.isteer.connect.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.PushSubscription;
import com.isteer.connect.repo.PushSubscriptionRepo;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Utils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.security.Security;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/** Sends Web Push (VAPID) to phones and browsers. Works on Android, desktop and iOS 16.4+ home-screen apps. */
@Slf4j
@Service
public class PushSender {
    private final PushSubscriptionRepo subs;
    private final ObjectMapper json;
    private final PushService push;

    public PushSender(PushSubscriptionRepo subs, ObjectMapper json, AppProperties props) {
        this.subs = subs;
        this.json = json;
        PushService p = null;
        var c = props.push();
        if (c.vapidPublicKey() != null && !c.vapidPublicKey().isBlank()) {
            try {
                if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) Security.addProvider(new BouncyCastleProvider());
                p = new PushService();
                p.setPublicKey(Utils.loadPublicKey(c.vapidPublicKey()));
                p.setPrivateKey(Utils.loadPrivateKey(c.vapidPrivateKey()));
                p.setSubject(c.subject());
            } catch (Exception e) {
                log.error("Web push disabled: VAPID keys could not be loaded ({})", e.getMessage());
                p = null;
            }
        } else {
            log.warn("Web push disabled: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set");
        }
        this.push = p;
    }

    public boolean enabled() { return push != null; }

    @Async
    public void send(Collection<Long> userIds, String title, String body, String url, String tag) {
        deliver("CONNECT", userIds, title, body, url, tag);
    }

    /** Sends to the devices registered for one app only (CONNECT, PULSE or PULSE_ADMIN). */
    @Async
    public void sendTo(String app, Collection<Long> userIds, String title, String body, String url, String tag) {
        deliver(app, userIds, title, body, url, tag);
    }

    private void deliver(String app, Collection<Long> userIds, String title, String body, String url, String tag) {
        if (push == null || userIds.isEmpty()) return;
        List<PushSubscription> list = subs.findByUserIdInAndApp(userIds, app);
        byte[] payload;
        try {
            payload = json.writeValueAsBytes(Map.of("title", title, "body", body == null ? "" : truncate(body), "url", url == null ? "/" : url,
                    "tag", tag == null ? "" : tag));
        } catch (Exception e) { return; }
        for (PushSubscription s : list) {
            try {
                var res = push.send(new Notification(s.getEndpoint(), s.getP256dh(), s.getAuth(), payload), nl.martijndwars.webpush.Encoding.AES128GCM);
                int code = res.getStatusLine().getStatusCode();
                if (code == 404 || code == 410) subs.delete(s);
                else if (code >= 400) log.debug("Push to {} failed with {}", s.getId(), code);
            } catch (Exception e) {
                log.debug("Push failed: {}", e.getMessage());
            }
        }
    }

    private static String truncate(String s) { return s.length() > 180 ? s.substring(0, 177) + "…" : s; }
}
