package com.isteer.connect.pulse;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.service.Jobs;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Background work for Pulse (and the time-based Connect jobs).
 *
 * The free server sleeps when nobody uses it, so a plain timer can't be trusted. Every job here is
 * "catch-up" style and runs at most once per key: it is called every few minutes while the server is awake,
 * and a GitHub Actions schedule calls /api/internal/tick to wake the server at the right times.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PulseJobs {
    private final PulseStore store;
    private final PulseClock clock;
    private final PulseNotify notify;
    private final PulseReport report;
    private final PulseAdminService admin;
    private final AppProperties props;
    private final Jobs connectJobs;

    @EventListener(ApplicationReadyEvent.class)
    public void grantBootstrapAdmins() {
        store.grantAdminByEmails(props.adminEmails());
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 60_000)
    public void timer() {
        try { tick(); } catch (Exception e) { log.warn("Scheduled tick failed: {}", e.getMessage()); }
    }

    /** Runs whatever is due. Safe to call any number of times. */
    public synchronized Map<String, Object> tick() {
        Map<String, Object> out = new LinkedHashMap<>();
        ZonedDateTime now = clock.zonedNow();
        out.put("now", now.toString());
        try { connectJobs.publishScheduled(); } catch (Exception e) { log.warn("publishScheduled: {}", e.getMessage()); }
        if (now.getHour() >= 9) {
            try { connectJobs.celebrations(); out.put("celebrations", "checked"); } catch (Exception e) { log.warn("celebrations: {}", e.getMessage()); }
        }
        out.put("reminder", reminder(now));
        out.put("weeklyReport", weekly(now));
        out.put("purgedNotifications", store.purgeOldNotifications());
        return out;
    }

    /** Evening nudge to people who haven't sent today's update (workdays only). */
    String reminder(ZonedDateTime now) {
        var s = admin.settings();
        LocalDate today = now.toLocalDate();
        if (!Boolean.TRUE.equals(s.reminderEnabled())) return "off";
        if (PulseClock.weekend(today) || !store.holidays(today, today).isEmpty()) return "not a workday";
        if (now.getHour() < s.reminderHour()) return "later";
        if (!store.claimJob("pulse-reminder", today.toString())) return "already sent";
        var people = store.participants(null);
        var entries = store.entries(people.stream().map(PulseStore.UserRow::id).toList(), today, today);
        var done = entries.stream().map(PulseStore.EntryRow::userId).toList();
        List<Long> pending = people.stream().filter(u -> u.pulseStart() != null && !today.isBefore(u.pulseStart()))
                .map(PulseStore.UserRow::id).filter(id -> !done.contains(id)).toList();
        notify.reminder(pending, "Today's update is due by midnight",
                "Take two minutes to note your activity, progress and outcome for today.");
        return "sent to " + pending.size();
    }

    /** The weekly email: sent on the chosen day and hour, covering the 7 days before. Sent late if the server was asleep. */
    String weekly(ZonedDateTime now) {
        var s = admin.settings();
        DayOfWeek day = DayOfWeek.valueOf(s.reportDay());
        LocalDate today = now.toLocalDate();
        LocalDate due = today.getDayOfWeek() == day && now.getHour() >= s.reportHour()
                ? today : today.with(TemporalAdjusters.previous(day));
        LocalDate from = due.minusDays(7), to = due.minusDays(1);
        String key = due.toString();
        boolean anyone = store.participants(null).stream().anyMatch(u -> u.pulseStart() != null && !u.pulseStart().isAfter(to));
        if (!store.claimJob("pulse-weekly", key)) return "already sent for " + key;
        if (!anyone) return "nobody to report on for " + key;
        try {
            int n = report.send(from, to, report.recipients());
            log.info("Weekly Pulse report {}..{} sent to {} recipient(s)", from, to, n);
            return "sent to " + n + " for " + from + ".." + to;
        } catch (Exception e) {
            store.releaseJob("pulse-weekly", key); // try again on the next tick
            log.warn("Weekly report failed: {}", e.getMessage());
            return "failed: " + e.getMessage();
        }
    }
}
