package com.isteer.connect.pulse;

import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.pulse.PulseStore.EntryRow;
import com.isteer.connect.pulse.PulseStore.UserRow;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

/** Loads entries and holidays for many people at once and turns them into calendars and statistics. */
@Component
@RequiredArgsConstructor
public class PulseAnalytics {
    private final PulseStore store;
    private final PulseClock clock;

    /** Everything needed to answer questions about a set of people over a date range. */
    public final class Snapshot {
        public final LocalDate from, to, today;
        public final List<UserRow> users;
        public final Set<LocalDate> holidays;
        public final List<Holiday> holidayList;
        final Map<Long, Map<LocalDate, EntryRow>> byUser = new HashMap<>();

        Snapshot(List<UserRow> users, LocalDate from, LocalDate to) {
            this.users = users;
            this.from = from;
            this.to = to;
            this.today = clock.today();
            this.holidayList = store.holidays(from, to);
            this.holidays = holidayList.stream().map(Holiday::date).collect(Collectors.toSet());
            for (EntryRow e : store.entries(users.stream().map(UserRow::id).toList(), from, to))
                byUser.computeIfAbsent(e.userId(), k -> new HashMap<>()).put(e.date(), e);
        }

        public Map<LocalDate, EntryRow> entriesOf(long userId) { return byUser.getOrDefault(userId, Map.of()); }

        public Map<LocalDate, String> kinds(long userId) {
            Map<LocalDate, String> m = new HashMap<>();
            entriesOf(userId).forEach((d, e) -> m.put(d, e.kind()));
            return m;
        }

        public Stats stats(UserRow u, LocalDate a, LocalDate b) {
            return toDto(PulseCalendar.stats(a, b, today, u.pulseStart(), kinds(u.id()), holidays));
        }

        public Stats stats(UserRow u) { return stats(u, from, to); }

        public List<DayCell> cells(UserRow u, LocalDate a, LocalDate b) {
            var entries = entriesOf(u.id());
            return PulseCalendar.days(a, b, today, u.pulseStart(), kinds(u.id()), holidays).stream()
                    .map(d -> new DayCell(d.date(), d.status().name(),
                            Optional.ofNullable(entries.get(d.date())).map(e -> PulseText.preview(e.activity(), 90)).orElse(null)))
                    .toList();
        }

        /** Team submission rate per day (only days with at least one expected person get a rate). */
        public List<Point> series() {
            List<Point> out = new ArrayList<>();
            LocalDate end = to.isAfter(today) ? today : to;
            for (LocalDate d = from; !d.isAfter(end); d = d.plusDays(1)) {
                int expected = 0, submitted = 0;
                boolean hol = holidays.contains(d);
                for (UserRow u : users) {
                    var e = entriesOf(u.id()).get(d);
                    var s = PulseCalendar.status(d, today, u.pulseStart(), e == null ? null : e.kind(), hol);
                    if (s == PulseCalendar.Status.SUBMITTED) { expected++; submitted++; }
                    else if (s == PulseCalendar.Status.MISSED) expected++;
                }
                out.add(new Point(d, expected, submitted, expected == 0 ? null : Math.round(1000.0 * submitted / expected) / 10.0));
            }
            return out;
        }

        public Double teamRate() {
            int e = 0, s = 0;
            for (UserRow u : users) { var st = stats(u); e += st.expected(); s += st.submitted(); }
            return e == 0 ? null : Math.round(1000.0 * s / e) / 10.0;
        }

        public int reportCount() {
            return (int) byUser.values().stream().flatMap(m -> m.values().stream()).filter(e -> "REPORT".equals(e.kind())).count();
        }

        public List<Challenge> challenges(int limit) {
            Map<Long, UserRow> u = users.stream().collect(Collectors.toMap(UserRow::id, x -> x));
            return byUser.values().stream().flatMap(m -> m.values().stream())
                    .filter(e -> "REPORT".equals(e.kind()) && !PulseText.blank(e.challenges()))
                    .sorted(Comparator.comparing(EntryRow::date).reversed().thenComparing(EntryRow::submittedAt, Comparator.reverseOrder()))
                    .limit(limit)
                    .map(e -> new Challenge(u.get(e.userId()).person(), e.date(), e.challenges()))
                    .toList();
        }

        public List<Keyword> keywords(int top) {
            return PulseText.keywords(byUser.values().stream().flatMap(m -> m.values().stream())
                    .filter(e -> "REPORT".equals(e.kind())).map(e -> e.activity() + "\n" + Objects.toString(e.outcome(), "")).toList(), top);
        }
    }

    public Snapshot snapshot(List<UserRow> users, LocalDate from, LocalDate to) { return new Snapshot(users, from, to); }

    public static Stats toDto(PulseCalendar.Stats s) {
        return new Stats(s.expected(), s.submitted(), s.missed(), s.extra(), s.leave(), s.streak(), s.rate());
    }

    public static LocalDate weekStart(LocalDate d) { return d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)); }
}
