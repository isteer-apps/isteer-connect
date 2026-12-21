package com.isteer.connect.pulse;

import com.isteer.connect.config.AppProperties;
import org.springframework.stereotype.Component;

import java.time.*;

/** All Pulse dates are company dates (India time by default): "today" ends at midnight there. */
@Component
public class PulseClock {
    public static final Duration EDIT_WINDOW = Duration.ofHours(1);
    private final ZoneId zone;
    private Clock clock;

    public PulseClock(AppProperties props) {
        this.zone = ZoneId.of(props.timezone());
        this.clock = Clock.system(zone);
    }

    public ZoneId zone() { return zone; }
    public Instant now() { return clock.instant(); }
    public LocalDate today() { return LocalDate.now(clock); }
    public ZonedDateTime zonedNow() { return ZonedDateTime.now(clock); }

    /** The moment a day closes for submissions: 00:00 of the next day, company time. */
    public Instant deadline(LocalDate day) { return day.plusDays(1).atStartOfDay(zone).toInstant(); }

    /** An entry can be edited for one hour after it was first submitted, and never after its day has closed. */
    public Instant editableUntil(LocalDate day, Instant submittedAt) {
        Instant hour = submittedAt.plus(EDIT_WINDOW);
        Instant close = deadline(day);
        return hour.isBefore(close) ? hour : close;
    }

    public static boolean weekend(LocalDate d) {
        return d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
    }

    /** Test hook: freeze or move the clock. Not used in production. */
    void setClock(Clock c) { this.clock = c; }
}
