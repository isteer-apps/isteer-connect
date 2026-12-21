package com.isteer.connect.pulse;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.service.PushSender;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

/** In-app notifications plus phone/browser push for the two Pulse apps. */
@Component
@RequiredArgsConstructor
public class PulseNotify {
    private final PulseStore store;
    private final PushSender push;
    private final AppProperties props;

    public String userUrl(String path) { return trim(props.pulse().userUrl()) + path; }
    public String adminUrl(String path) { return trim(props.pulse().adminUrl()) + path; }

    /** An admin wrote feedback on someone's day (or in their general thread). */
    public void feedback(long userId, String adminName, LocalDate date, String body) {
        String link = date == null ? "/messages" : "/day/" + date;
        String title = date == null ? adminName + " sent you a message" : adminName + " commented on your " + PulseText.day(date) + " update";
        store.notify(List.of(userId), "FEEDBACK", title, body, link);
        push.sendTo("PULSE", List.of(userId), title, body, userUrl(link), "pulse-feedback-" + (date == null ? "general" : date));
    }

    /** An employee replied or contacted the admins. */
    public void toAdmins(long fromUserId, String fromName, LocalDate date, String body) {
        List<Long> admins = store.admins().stream().map(PulseStore.UserRow::id).filter(id -> id != fromUserId).toList();
        if (admins.isEmpty()) return;
        String title = date == null ? fromName + " sent a message" : fromName + " replied on " + PulseText.day(date);
        push.sendTo("PULSE_ADMIN", admins, title, body, adminUrl("/inbox?u=" + fromUserId + (date == null ? "" : "&d=" + date)), "pulse-inbox-" + fromUserId);
    }

    public void reminder(Collection<Long> userIds, String title, String body) {
        if (userIds.isEmpty()) return;
        store.notify(userIds, "REMINDER", title, body, "/");
        push.sendTo("PULSE", userIds, title, body, userUrl("/"), "pulse-reminder");
    }

    private static String trim(String u) { return u == null ? "" : u.endsWith("/") ? u.substring(0, u.length() - 1) : u; }
}
