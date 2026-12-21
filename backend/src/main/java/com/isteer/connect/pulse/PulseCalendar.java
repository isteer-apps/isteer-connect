package com.isteer.connect.pulse;

import java.time.LocalDate;
import java.util.*;

/**
 * Pure rules for day colours and statistics. No database access, so it is easy to test.
 *
 * A weekday counts as "expected" when the person was taking part that day, it is not a holiday,
 * and they were not on leave. Saturdays and Sundays are never expected and never shown as missed;
 * a report sent on a weekend or holiday is shown in its own colour and counted as extra.
 */
public final class PulseCalendar {
    private PulseCalendar() {}

    public enum Status {
        SUBMITTED,          // report on an expected day
        EXTRA,              // report on a weekend or holiday
        LEAVE,              // day marked as leave
        HOLIDAY,            // company holiday, nothing submitted
        WEEKEND,            // Saturday/Sunday, nothing submitted
        MISSED,             // expected weekday in the past with no report
        PENDING,            // today, expected, not yet submitted
        FUTURE,             // after today
        NOT_STARTED         // before the person started using Pulse
    }

    public record Day(LocalDate date, Status status) {}

    public record Stats(int expected, int submitted, int missed, int extra, int leave, int streak, Double rate) {}

    public static Status status(LocalDate d, LocalDate today, LocalDate start, String kind, boolean holiday) {
        boolean weekend = PulseClock.weekend(d);
        if ("REPORT".equals(kind)) return (weekend || holiday) ? Status.EXTRA : Status.SUBMITTED;
        if ("LEAVE".equals(kind)) return Status.LEAVE;
        if (d.isAfter(today)) return holiday ? Status.HOLIDAY : weekend ? Status.WEEKEND : Status.FUTURE;
        if (holiday) return Status.HOLIDAY;
        if (weekend) return Status.WEEKEND;
        if (start == null || d.isBefore(start)) return Status.NOT_STARTED;
        if (d.equals(today)) return Status.PENDING;
        return Status.MISSED;
    }

    public static List<Day> days(LocalDate from, LocalDate to, LocalDate today, LocalDate start,
                                 Map<LocalDate, String> kinds, Set<LocalDate> holidays) {
        List<Day> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1))
            out.add(new Day(d, status(d, today, start, kinds.get(d), holidays.contains(d))));
        return out;
    }

    /**
     * Statistics for a date range. Today only counts as expected once it has been submitted,
     * so nobody looks behind during the day.
     */
    public static Stats stats(LocalDate from, LocalDate to, LocalDate today, LocalDate start,
                              Map<LocalDate, String> kinds, Set<LocalDate> holidays) {
        int expected = 0, submitted = 0, missed = 0, extra = 0, leave = 0;
        LocalDate end = to.isAfter(today) ? today : to;
        for (LocalDate d = from; !d.isAfter(end); d = d.plusDays(1)) {
            Status s = status(d, today, start, kinds.get(d), holidays.contains(d));
            switch (s) {
                case SUBMITTED -> { expected++; submitted++; }
                case MISSED -> { expected++; missed++; }
                case EXTRA -> extra++;
                case LEAVE -> leave++;
                default -> {}
            }
        }
        Double rate = expected == 0 ? null : Math.round(1000.0 * submitted / expected) / 10.0;
        return new Stats(expected, submitted, missed, extra, leave, streak(today, start, kinds, holidays), rate);
    }

    /** Expected days in a row with a report, counting back from today (or yesterday if today is still open). */
    public static int streak(LocalDate today, LocalDate start, Map<LocalDate, String> kinds, Set<LocalDate> holidays) {
        if (start == null) return 0;
        int n = 0;
        for (LocalDate d = today; !d.isBefore(start) && n < 400; d = d.minusDays(1)) {
            Status s = status(d, today, start, kinds.get(d), holidays.contains(d));
            if (s == Status.SUBMITTED) n++;
            else if (s == Status.MISSED) break;
            // weekends, holidays, leave and a still-open today neither add nor break the streak
        }
        return n;
    }
}
