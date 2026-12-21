package com.isteer.connect.pulse;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.pulse.PulseStore.EntryRow;
import com.isteer.connect.pulse.PulseStore.UserRow;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

/** Admin side of iSteer Pulse: dashboard, people, calendars, feedback, groups, insights and settings. */
@Service
@RequiredArgsConstructor
public class PulseAdminService {
    private final PulseStore store;
    private final PulseClock clock;
    private final PulseAnalytics analytics;
    private final PulseNotify notify;
    private final PulseService pulse;

    public UserRow requireAdmin(long userId) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.unauthorized("Please sign in again."));
        if (!u.pulseAdmin() || !"ACTIVE".equals(u.status())) throw ApiException.forbidden("You don't have admin access to iSteer Pulse.");
        return u;
    }

    // ---------- dashboard ----------
    public Overview overview(Long groupId, LocalDate from, LocalDate to) {
        LocalDate today = clock.today();
        List<UserRow> people = store.participants(groupId);
        long days = Duration.between(from.atStartOfDay(), to.plusDays(1).atStartOfDay()).toDays();
        var current = analytics.snapshot(people, from, to);
        var previous = analytics.snapshot(people, from.minusDays(days), from.minusDays(1));

        // Today
        var todaySnap = analytics.snapshot(people, today, today);
        boolean holiday = !todaySnap.holidayList.isEmpty();
        boolean weekend = PulseClock.weekend(today);
        List<Submitted> submitted = new ArrayList<>();
        List<Person> pending = new ArrayList<>(), leave = new ArrayList<>();
        int expected = 0;
        for (UserRow u : people) {
            EntryRow e = todaySnap.entriesOf(u.id()).get(today);
            if (e != null && "REPORT".equals(e.kind())) submitted.add(new Submitted(u.person(), e.submittedAt(), PulseText.preview(e.activity(), 120)));
            else if (e != null) leave.add(u.person());
            else if (!weekend && !holiday && u.pulseStart() != null && !today.isBefore(u.pulseStart())) pending.add(u.person());
            if (!weekend && !holiday && (e == null || "REPORT".equals(e.kind())) && u.pulseStart() != null && !today.isBefore(u.pulseStart())) expected++;
        }
        submitted.sort(Comparator.comparing(Submitted::at));
        String note = holiday ? "Holiday: " + todaySnap.holidayList.get(0).name() : weekend ? "Weekend – reports are optional" : null;
        var todayBlock = new TodayBlock(today, !weekend && !holiday, note, expected, submitted, pending, leave);

        // People who need attention: lowest rate in the period with at least 2 missed days
        var rows = rows(people, current, null);
        var attention = rows.stream().filter(r -> r.range().missed() >= 2)
                .sorted(Comparator.comparing((PersonRow r) -> r.range().rate() == null ? 100.0 : r.range().rate())).limit(6).toList();

        int unread = store.unreadForAdmins().values().stream().mapToInt(Integer::intValue).sum();
        var challenges = current.challenges(500);
        return new Overview(today, from, to, people.size(), todayBlock, current.teamRate(), previous.teamRate(),
                current.reportCount(), challenges.size(), unread, current.series(), challenges.stream().limit(6).toList(), attention);
    }

    // ---------- people ----------
    public List<PersonRow> people(Long groupId, LocalDate from, LocalDate to, boolean includeInactive) {
        List<UserRow> people = includeInactive ? store.allPulseUsers(groupId) : store.participants(groupId);
        var snap = analytics.snapshot(people, minDate(from, PulseAnalytics.weekStart(clock.today())), maxDate(to, clock.today()));
        return rows(people, snap, new LocalDate[]{from, to});
    }

    private List<PersonRow> rows(List<UserRow> people, PulseAnalytics.Snapshot snap, LocalDate[] range) {
        Map<Long, List<GroupRef>> groups = store.groupsByUser();
        Map<Long, Instant> last = store.lastSubmittedAll();
        Map<Long, Integer> unread = store.unreadForAdmins();
        LocalDate ws = PulseAnalytics.weekStart(snap.today);
        LocalDate a = range == null ? snap.from : range[0], b = range == null ? snap.to : range[1];
        List<PersonRow> out = new ArrayList<>();
        for (UserRow u : people) {
            List<DayCell> week = snap.from.isAfter(ws) ? List.of() : snap.cells(u, ws, ws.plusDays(6));
            out.add(new PersonRow(u.person(), groups.getOrDefault(u.id(), List.of()), u.pulseActive(), u.pulseStart(), u.pulseAdmin(),
                    snap.stats(u, a, b), week, last.get(u.id()), unread.getOrDefault(u.id(), 0)));
        }
        return out;
    }

    public PersonDetail person(long userId, YearMonth month) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.notFound("Person not found."));
        LocalDate today = clock.today();
        LocalDate ma = month.atDay(1), mb = month.atEndOfMonth();
        LocalDate start = u.pulseStart() == null ? today : u.pulseStart();
        LocalDate from = minDate(minDate(ma, today.minusDays(7 * 12)), start);
        var snap = analytics.snapshot(List.of(u), from, maxDate(mb, today));
        var row = rows(List.of(u), snap, new LocalDate[]{today.minusDays(29), today}).get(0);

        List<Entry> entries = snap.entriesOf(u.id()).values().stream().filter(e -> !e.date().isBefore(ma) && !e.date().isAfter(mb))
                .sorted(Comparator.comparing(EntryRow::date)).map(pulse::toEntry).toList();

        List<WeekPoint> weeks = new ArrayList<>();
        LocalDate ws = PulseAnalytics.weekStart(today);
        for (int i = 11; i >= 0; i--) {
            LocalDate w = ws.minusWeeks(i);
            var st = snap.stats(u, w, w.plusDays(6));
            weeks.add(new WeekPoint(w, st.expected(), st.submitted(), st.rate()));
        }
        return new PersonDetail(row, month.toString(), snap.cells(u, ma, mb), entries,
                snap.holidayList.stream().filter(h -> !h.date().isBefore(ma) && !h.date().isAfter(mb)).toList(),
                snap.stats(u, today.minusDays(29), today), snap.stats(u, start, today), weeks);
    }

    @Transactional
    public AdminDayRes day(long userId, LocalDate date) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.notFound("Person not found."));
        var snap = analytics.snapshot(List.of(u), date, date);
        var e = snap.entriesOf(u.id()).get(date);
        store.markThreadRead(u.id(), date, true);
        return new AdminDayRes(u.person(), date, snap.cells(u, date, date).get(0).status(), e == null ? null : pulse.toEntry(e),
                store.thread(u.id(), date), snap.holidayList.isEmpty() ? null : snap.holidayList.get(0));
    }

    @Transactional
    public Comment comment(UserRow admin, long userId, AdminCommentReq r) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.notFound("Person not found."));
        String body = PulseText.clean(r.body());
        if (body == null) throw ApiException.badRequest("Write a comment first.");
        long id = store.addComment(u.id(), r.date(), admin.id(), true, body);
        store.markThreadRead(u.id(), r.date(), true);
        notify.feedback(u.id(), admin.name().split(" ")[0], r.date(), body);
        return store.thread(u.id(), r.date()).stream().filter(c -> c.id() == id).findFirst().orElseThrow();
    }

    @Transactional
    public ThreadRes thread(long userId, LocalDate date) {
        UserRow u = store.user(userId).orElseThrow(() -> ApiException.notFound("Person not found."));
        store.markThreadRead(u.id(), date, true);
        return new ThreadRes(u.person(), date, store.thread(u.id(), date));
    }

    public List<PulseDto.InboxThread> inbox() { return store.threads(); }

    @Transactional
    public void patchPerson(long userId, PersonPatch p) {
        store.user(userId).orElseThrow(() -> ApiException.notFound("Person not found."));
        if (p.active() != null) store.setActive(userId, p.active(), clock.today());
        if (p.start() != null) {
            if (p.start().isAfter(clock.today().plusDays(60))) throw ApiException.badRequest("The start date is too far ahead.");
            store.setStart(userId, p.start());
        }
    }

    // ---------- insights ----------
    public Insights insights(Long groupId, LocalDate from, LocalDate to) {
        List<UserRow> people = store.participants(groupId);
        var snap = analytics.snapshot(people, from, to);
        var rows = rows(people, analytics.snapshot(people, minDate(from, PulseAnalytics.weekStart(clock.today())), maxDate(to, clock.today())),
                new LocalDate[]{from, to});
        int extra = rows.stream().mapToInt(r -> r.range().extra()).sum();
        int leave = rows.stream().mapToInt(r -> r.range().leave()).sum();

        List<GroupStat> gs = new ArrayList<>();
        if (groupId == null) {
            Map<Long, PersonRow> byId = rows.stream().collect(Collectors.toMap(r -> r.person().id(), r -> r));
            for (GroupRes g : store.groups()) {
                int e = 0, s = 0, n = 0, entries = 0;
                for (Person m : g.members()) {
                    PersonRow r = byId.get(m.id());
                    if (r == null) continue;
                    n++; e += r.range().expected(); s += r.range().submitted(); entries += r.range().submitted() + r.range().extra();
                }
                gs.add(new GroupStat(new GroupRef(g.id(), g.name(), g.color()), n, e == 0 ? null : Math.round(1000.0 * s / e) / 10.0, entries));
            }
        }
        return new Insights(from, to, people.size(), snap.teamRate(), snap.reportCount(), extra, leave, snap.series(), rows,
                snap.challenges(200), snap.keywords(18), gs);
    }

    /** CSV of every report and leave day in a range, for Excel. */
    public String exportCsv(Long groupId, LocalDate from, LocalDate to) {
        List<UserRow> people = store.allPulseUsers(groupId);
        var snap = analytics.snapshot(people, from, to);
        Map<Long, List<GroupRef>> groups = store.groupsByUser();
        StringBuilder sb = new StringBuilder("\uFEFFDate,Day,Name,Email,Groups,Status,Activity,Progress,Outcome,Challenges,Submitted at (local),Edits\n");
        var fmt = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(clock.zone());
        for (UserRow u : people) {
            String gn = groups.getOrDefault(u.id(), List.of()).stream().map(GroupRef::name).collect(Collectors.joining("; "));
            for (DayCell c : snap.cells(u, from, to.isAfter(snap.today) ? snap.today : to)) {
                if (c.status().equals("NOT_STARTED") || c.status().equals("FUTURE")) continue;
                if ((c.status().equals("WEEKEND") || c.status().equals("HOLIDAY"))) continue;
                EntryRow e = snap.entriesOf(u.id()).get(c.date());
                sb.append(String.join(",", c.date().toString(), c.date().getDayOfWeek().toString().substring(0, 3), csv(u.name()), csv(u.email()),
                        csv(gn), c.status(), csv(e == null ? null : e.activity()), csv(e == null ? null : e.progress()),
                        csv(e == null ? null : e.outcome()), csv(e == null ? null : e.challenges()),
                        e == null || !"REPORT".equals(e.kind()) ? "" : fmt.format(e.submittedAt()),
                        e == null ? "" : String.valueOf(e.editCount()))).append('\n');
            }
        }
        return sb.toString();
    }

    static String csv(String s) {
        if (s == null) return "";
        String t = s.replace("\"", "\"\"");
        if (t.startsWith("=") || t.startsWith("+") || t.startsWith("-") || t.startsWith("@")) t = "'" + t; // no formulas in Excel
        return "\"" + t + "\"";
    }

    // ---------- groups ----------
    public List<GroupRes> groups() { return store.groups(); }

    @Transactional
    public GroupRes createGroup(UserRow admin, GroupReq r) {
        if (store.groupNameTaken(r.name(), null)) throw ApiException.conflict("A group with this name already exists.");
        long id = store.createGroup(r, admin.id());
        if (r.memberIds() != null) store.setMembers(id, r.memberIds());
        return store.group(id).orElseThrow();
    }

    @Transactional
    public GroupRes updateGroup(long id, GroupReq r) {
        store.group(id).orElseThrow(() -> ApiException.notFound("Group not found."));
        if (store.groupNameTaken(r.name(), id)) throw ApiException.conflict("A group with this name already exists.");
        store.updateGroup(id, r);
        if (r.memberIds() != null) store.setMembers(id, r.memberIds());
        return store.group(id).orElseThrow();
    }

    @Transactional
    public void deleteGroup(long id) { store.deleteGroup(id); }

    // ---------- admins, holidays, settings ----------
    public List<Person> admins() { return store.admins().stream().map(UserRow::person).toList(); }

    @Transactional
    public Person addAdmin(String email) {
        UserRow u = store.userByEmail(email.trim()).orElseThrow(() ->
                ApiException.notFound("No account with this email yet. Ask them to sign in to Pulse once, then add them."));
        if (!"ACTIVE".equals(u.status())) throw ApiException.badRequest("This account isn't active.");
        store.setAdmin(u.id(), true);
        return u.person();
    }

    @Transactional
    public void removeAdmin(UserRow me, long userId) {
        if (store.admins().size() <= 1) throw ApiException.badRequest("There must be at least one admin.");
        if (me.id() == userId && store.admins().size() <= 1) throw ApiException.badRequest("You are the only admin.");
        store.setAdmin(userId, false);
    }

    public List<Holiday> holidays(int year) { return store.holidays(LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31)); }

    @Transactional
    public void addHoliday(HolidayReq r) { store.upsertHoliday(r.date(), r.name().trim()); }

    @Transactional
    public void deleteHoliday(LocalDate d) { store.deleteHoliday(d); }

    public Settings settings() {
        Map<String, String> m = store.settings();
        String recipients = m.getOrDefault("report_recipients",
                store.admins().stream().map(UserRow::email).collect(Collectors.joining(", ")));
        return new Settings(recipients, m.getOrDefault("report_day", "MONDAY"), Integer.parseInt(m.getOrDefault("report_hour", "9")),
                Boolean.parseBoolean(m.getOrDefault("reminder_enabled", "true")), Integer.parseInt(m.getOrDefault("reminder_hour", "18")));
    }

    @Transactional
    public Settings saveSettings(Settings s) {
        if (s.reportRecipients() != null) {
            var list = Arrays.stream(s.reportRecipients().split("[,;\\s]+")).map(String::trim).filter(x -> !x.isEmpty()).toList();
            for (String e : list) if (!e.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) throw ApiException.badRequest("'" + e + "' is not a valid email.");
            store.setSetting("report_recipients", String.join(", ", list));
        }
        if (s.reportDay() != null) store.setSetting("report_day", s.reportDay());
        if (s.reportHour() != null) store.setSetting("report_hour", String.valueOf(s.reportHour()));
        if (s.reminderEnabled() != null) store.setSetting("reminder_enabled", String.valueOf(s.reminderEnabled()));
        if (s.reminderHour() != null) store.setSetting("reminder_hour", String.valueOf(s.reminderHour()));
        return settings();
    }

    static LocalDate minDate(LocalDate a, LocalDate b) { return a.isBefore(b) ? a : b; }
    static LocalDate maxDate(LocalDate a, LocalDate b) { return a.isAfter(b) ? a : b; }
}
