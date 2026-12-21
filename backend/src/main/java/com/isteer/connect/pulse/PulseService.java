package com.isteer.connect.pulse;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.pulse.PulseStore.EntryRow;
import com.isteer.connect.pulse.PulseStore.UserRow;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

/** What an employee can do in the Pulse app. Every rule is checked here, never only in the app. */
@Service
@RequiredArgsConstructor
public class PulseService {
    static final int LEAVE_AHEAD_DAYS = 90;

    private final PulseStore store;
    private final PulseClock clock;
    private final PulseAnalytics analytics;
    private final PulseNotify notify;

    UserRow participant(long userId) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.unauthorized("Please sign in again."));
        if (!"ACTIVE".equals(u.status())) throw ApiException.forbidden("Daily reporting is only for current iSteer employees.");
        if (!u.pulseActive()) {
            store.activate(userId, clock.today());
            u = store.user(userId).orElseThrow();
        }
        return u;
    }

    public MeRes me(long userId) {
        UserRow u = participant(userId);
        LocalDate today = clock.today();
        var snap = analytics.snapshot(List.of(u), today.minusDays(120), today.plusDays(LEAVE_AHEAD_DAYS));
        EntryRow todays = snap.entriesOf(u.id()).get(today);
        Holiday hol = snap.holidayList.stream().filter(h -> h.date().equals(today)).findFirst().orElse(null);
        return new MeRes(u.person(), u.pulseAdmin(), u.pulseActive(), u.pulseStart(), today, clock.now(), clock.deadline(today),
                PulseClock.weekend(today), hol, todays == null ? null : toEntry(todays),
                snap.stats(u, today.minusDays(29), today), snap.stats(u, PulseAnalytics.weekStart(today), today),
                store.groupsOf(u.id()), store.unreadNotifications(u.id()), store.unreadForUser(u.id()),
                u.pulseAdmin() ? notify.adminUrl("") : null);
    }

    /** Submit today's report, or edit it within an hour of first submitting. Closed at midnight. */
    @Transactional
    public Entry saveToday(long userId, EntryReq r) {
        UserRow u = participant(userId);
        LocalDate today = clock.today();
        Instant now = clock.now();
        EntryReq clean = new EntryReq(PulseText.clean(r.activity()), PulseText.clean(r.progress()),
                PulseText.clean(r.outcome()), PulseText.clean(r.challenges()));
        if (clean.activity() == null || clean.activity().length() < 3) throw ApiException.badRequest("Please describe your activity for today.");

        var existing = store.entry(u.id(), today);
        if (existing.isPresent() && "REPORT".equals(existing.get().kind())) {
            EntryRow e = existing.get();
            if (!now.isBefore(clock.editableUntil(today, e.submittedAt())))
                throw ApiException.conflict("Today's update can no longer be edited. Edits are allowed for 1 hour after submitting.");
            store.updateReport(u.id(), today, clean, now);
        } else {
            existing.ifPresent(e -> store.deleteEntry(u.id(), today, "LEAVE")); // working after all: replace the leave mark
            try { store.insertReport(u.id(), today, clean, now); }
            catch (DuplicateKeyException dup) { throw ApiException.conflict("Today's update was already submitted. Refresh to see it."); }
        }
        return toEntry(store.entry(u.id(), today).orElseThrow());
    }

    @Transactional
    public void markLeave(long userId, LocalDate date) {
        UserRow u = participant(userId);
        LocalDate today = clock.today();
        if (date.isBefore(today)) throw ApiException.badRequest("Past days can't be changed.");
        if (date.isAfter(today.plusDays(LEAVE_AHEAD_DAYS))) throw ApiException.badRequest("You can mark leave up to " + LEAVE_AHEAD_DAYS + " days ahead.");
        var e = store.entry(u.id(), date);
        if (e.isPresent()) {
            if ("LEAVE".equals(e.get().kind())) return;
            throw ApiException.conflict("You already submitted an update for this day.");
        }
        store.insertLeave(u.id(), date, clock.now());
    }

    @Transactional
    public void cancelLeave(long userId, LocalDate date) {
        UserRow u = participant(userId);
        if (date.isBefore(clock.today())) throw ApiException.badRequest("Past days can't be changed.");
        store.deleteEntry(u.id(), date, "LEAVE");
    }

    public CalendarRes calendar(long userId, YearMonth month) {
        UserRow u = participant(userId);
        LocalDate a = month.atDay(1), b = month.atEndOfMonth();
        var snap = analytics.snapshot(List.of(u), a, b);
        return new CalendarRes(month.toString(), snap.today, u.pulseStart(), snap.cells(u, a, b), snap.holidayList, snap.stats(u, a, b));
    }

    @Transactional
    public DayRes day(long userId, LocalDate date) {
        UserRow u = participant(userId);
        var snap = analytics.snapshot(List.of(u), date, date);
        var e = snap.entriesOf(u.id()).get(date);
        String status = snap.cells(u, date, date).get(0).status();
        store.markThreadRead(u.id(), date, false);
        Holiday hol = snap.holidayList.isEmpty() ? null : snap.holidayList.get(0);
        return new DayRes(date, status, e == null ? null : toEntry(e), store.thread(u.id(), date), hol);
    }

    @Transactional
    public List<Comment> messages(long userId) {
        UserRow u = participant(userId);
        store.markThreadRead(u.id(), null, false);
        return store.thread(u.id(), null);
    }

    /** Reply to feedback on a day, or contact the admins (date = null). */
    @Transactional
    public Comment comment(long userId, CommentReq r) {
        UserRow u = participant(userId);
        if (r.date() != null && r.date().isAfter(clock.today())) throw ApiException.badRequest("You can't comment on a future day.");
        String body = PulseText.clean(r.body());
        if (body == null) throw ApiException.badRequest("Write a message first.");
        long id = store.addComment(u.id(), r.date(), u.id(), false, body);
        notify.toAdmins(u.id(), u.name(), r.date(), body);
        return store.thread(u.id(), r.date()).stream().filter(c -> c.id() == id).findFirst().orElseThrow();
    }

    public List<Notification> notifications(long userId) { return store.notifications(userId); }

    @Transactional
    public void readNotifications(long userId) { store.readAllNotifications(userId); }

    Entry toEntry(EntryRow e) {
        Instant until = "REPORT".equals(e.kind()) ? clock.editableUntil(e.date(), e.submittedAt()) : null;
        boolean editable = until != null && clock.now().isBefore(until);
        return new Entry(e.date(), e.kind(), e.activity(), e.progress(), e.outcome(), e.challenges(),
                e.submittedAt(), e.updatedAt(), e.editCount(), until, editable);
    }

    static Map<String, Object> ok() { return Map.of("ok", true); }
}
