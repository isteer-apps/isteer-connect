package com.isteer.connect.pulse;

import com.isteer.connect.pulse.PulseDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/** Database access for Pulse (plain SQL: the queries are small and mostly aggregates). */
@Repository
@RequiredArgsConstructor
public class PulseStore {
    private final NamedParameterJdbcTemplate db;

    // ---------- row types ----------
    public record UserRow(long id, String name, String email, String username, String avatarUrl, String designation, String team,
                          String status, boolean pulseAdmin, boolean pulseActive, LocalDate pulseStart) {
        public Person person() { return new Person(id, name, email, username, avatarUrl, designation, team); }
    }
    public record EntryRow(long userId, LocalDate date, String kind, String activity, String progress, String outcome,
                           String challenges, Instant submittedAt, Instant updatedAt, int editCount) {}

    static final String USER_COLS = "u.id, u.full_name, u.email, u.username, u.avatar_url, u.designation, u.team, u.status, u.pulse_admin, u.pulse_active, u.pulse_start";
    static final RowMapper<UserRow> USER = (rs, i) -> new UserRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
            rs.getString(5), rs.getString(6), rs.getString(7), rs.getString(8), rs.getBoolean(9), rs.getBoolean(10), date(rs, 11));
    static final RowMapper<EntryRow> ENTRY = (rs, i) -> new EntryRow(rs.getLong("user_id"), date(rs, "entry_date"), rs.getString("kind"),
            rs.getString("activity"), rs.getString("progress"), rs.getString("outcome"), rs.getString("challenges"),
            inst(rs, "submitted_at"), inst(rs, "updated_at"), rs.getInt("edit_count"));

    static LocalDate date(ResultSet rs, int i) throws SQLException { var d = rs.getDate(i); return d == null ? null : d.toLocalDate(); }
    static LocalDate date(ResultSet rs, String c) throws SQLException { var d = rs.getDate(c); return d == null ? null : d.toLocalDate(); }
    static Instant inst(ResultSet rs, String c) throws SQLException { Timestamp t = rs.getTimestamp(c); return t == null ? null : t.toInstant(); }
    static MapSqlParameterSource p() { return new MapSqlParameterSource(); }
    static Timestamp ts(Instant i) { return i == null ? null : Timestamp.from(i); }

    // ---------- users ----------
    public Optional<UserRow> user(long id) {
        return db.query("select " + USER_COLS + " from users u where u.id = :id", p().addValue("id", id), USER).stream().findFirst();
    }

    public Optional<UserRow> userByEmail(String email) {
        return db.query("select " + USER_COLS + " from users u where lower(u.email) = lower(:e)", p().addValue("e", email), USER).stream().findFirst();
    }

    /** Everyone taking part in daily reporting (active Pulse users whose account is active). */
    public List<UserRow> participants(Long groupId) {
        String sql = "select " + USER_COLS + " from users u where u.pulse_active and u.status = 'ACTIVE'"
                + (groupId == null ? "" : " and exists (select 1 from pulse_group_members m where m.user_id = u.id and m.group_id = :g)")
                + " order by u.full_name";
        return db.query(sql, p().addValue("g", groupId), USER);
    }

    /** Participants plus people who were removed from reporting (so admins can turn them back on). */
    public List<UserRow> allPulseUsers(Long groupId) {
        String sql = "select " + USER_COLS + " from users u where (u.pulse_active or u.pulse_start is not null)"
                + (groupId == null ? "" : " and exists (select 1 from pulse_group_members m where m.user_id = u.id and m.group_id = :g)")
                + " order by u.full_name";
        return db.query(sql, p().addValue("g", groupId), USER);
    }

    public List<UserRow> admins() {
        return db.query("select " + USER_COLS + " from users u where u.pulse_admin and u.status = 'ACTIVE' order by u.full_name", p(), USER);
    }

    public void activate(long userId, LocalDate today) {
        db.update("update users set pulse_active = true, pulse_start = coalesce(pulse_start, :t) where id = :id",
                p().addValue("id", userId).addValue("t", today));
    }

    public void setActive(long userId, boolean active, LocalDate today) {
        db.update("update users set pulse_active = :a, pulse_start = coalesce(pulse_start, :t) where id = :id",
                p().addValue("id", userId).addValue("a", active).addValue("t", today));
    }

    public void setStart(long userId, LocalDate start) {
        db.update("update users set pulse_start = :s where id = :id", p().addValue("id", userId).addValue("s", start));
    }

    public void setAdmin(long userId, boolean admin) {
        db.update("update users set pulse_admin = :a where id = :id", p().addValue("id", userId).addValue("a", admin));
    }

    public void grantAdminByEmails(Collection<String> emails) {
        if (emails.isEmpty()) return;
        db.update("update users set pulse_admin = true where lower(email) in (:e)",
                p().addValue("e", emails.stream().map(String::toLowerCase).toList()));
    }

    // ---------- entries ----------
    public Optional<EntryRow> entry(long userId, LocalDate date) {
        return db.query("select * from pulse_entries where user_id = :u and entry_date = :d",
                p().addValue("u", userId).addValue("d", date), ENTRY).stream().findFirst();
    }

    public List<EntryRow> entries(Collection<Long> userIds, LocalDate from, LocalDate to) {
        if (userIds.isEmpty()) return List.of();
        return db.query("select * from pulse_entries where user_id in (:u) and entry_date between :f and :t order by entry_date",
                p().addValue("u", userIds).addValue("f", from).addValue("t", to), ENTRY);
    }

    public void insertReport(long userId, LocalDate date, EntryReq r, Instant now) {
        db.update("""
                insert into pulse_entries(user_id, entry_date, kind, activity, progress, outcome, challenges, submitted_at, updated_at)
                values (:u, :d, 'REPORT', :a, :p, :o, :c, :n, :n)""",
                p().addValue("u", userId).addValue("d", date).addValue("a", r.activity()).addValue("p", r.progress())
                        .addValue("o", r.outcome()).addValue("c", r.challenges()).addValue("n", ts(now)));
    }

    public void updateReport(long userId, LocalDate date, EntryReq r, Instant now) {
        db.update("""
                update pulse_entries set activity = :a, progress = :p, outcome = :o, challenges = :c, updated_at = :n, edit_count = edit_count + 1
                where user_id = :u and entry_date = :d and kind = 'REPORT'""",
                p().addValue("u", userId).addValue("d", date).addValue("a", r.activity()).addValue("p", r.progress())
                        .addValue("o", r.outcome()).addValue("c", r.challenges()).addValue("n", ts(now)));
    }

    public void insertLeave(long userId, LocalDate date, Instant now) {
        db.update("insert into pulse_entries(user_id, entry_date, kind, submitted_at, updated_at) values (:u, :d, 'LEAVE', :n, :n)",
                p().addValue("u", userId).addValue("d", date).addValue("n", ts(now)));
    }

    public int deleteEntry(long userId, LocalDate date, String kind) {
        return db.update("delete from pulse_entries where user_id = :u and entry_date = :d and kind = :k",
                p().addValue("u", userId).addValue("d", date).addValue("k", kind));
    }

    public Optional<Instant> lastSubmitted(long userId) {
        return db.query("select max(submitted_at) m from pulse_entries where user_id = :u and kind = 'REPORT'",
                p().addValue("u", userId), (rs, i) -> inst(rs, "m")).stream().filter(Objects::nonNull).findFirst();
    }

    public Map<Long, Instant> lastSubmittedAll() {
        Map<Long, Instant> m = new HashMap<>();
        db.query("select user_id, max(submitted_at) m from pulse_entries where kind = 'REPORT' group by user_id", p(),
                rs -> { m.put(rs.getLong(1), inst(rs, "m")); });
        return m;
    }

    // ---------- holidays ----------
    public List<Holiday> holidays(LocalDate from, LocalDate to) {
        return db.query("select day, name from pulse_holidays where day between :f and :t order by day",
                p().addValue("f", from).addValue("t", to), (rs, i) -> new Holiday(date(rs, 1), rs.getString(2)));
    }

    public void upsertHoliday(LocalDate d, String name) {
        db.update("insert into pulse_holidays(day, name) values (:d, :n) on conflict (day) do update set name = excluded.name",
                p().addValue("d", d).addValue("n", name));
    }

    public void deleteHoliday(LocalDate d) { db.update("delete from pulse_holidays where day = :d", p().addValue("d", d)); }

    // ---------- comments ----------
    private static final String COMMENT_SQL = """
            select c.id, c.entry_date, c.from_admin, c.body, c.created_at, c.read_at, %s
            from pulse_comments c join users u on u.id = c.author_id""".formatted(USER_COLS);

    private static final RowMapper<Comment> COMMENT = (rs, i) -> new Comment(rs.getLong("id"), date(rs, "entry_date"),
            new Person(rs.getLong(7), rs.getString(8), rs.getString(9), rs.getString(10), rs.getString(11), rs.getString(12), rs.getString(13)),
            rs.getBoolean("from_admin"), rs.getString("body"), inst(rs, "created_at"), rs.getTimestamp("read_at") != null);

    public List<Comment> thread(long ownerId, LocalDate date) {
        String where = date == null ? " where c.owner_id = :o and c.entry_date is null" : " where c.owner_id = :o and c.entry_date = :d";
        return db.query(COMMENT_SQL + where + " order by c.id", p().addValue("o", ownerId).addValue("d", date), COMMENT);
    }

    public long addComment(long ownerId, LocalDate date, long authorId, boolean fromAdmin, String body) {
        return Objects.requireNonNull(db.queryForObject("""
                insert into pulse_comments(owner_id, entry_date, author_id, from_admin, body)
                values (:o, :d, :a, :f, :b) returning id""",
                p().addValue("o", ownerId).addValue("d", date).addValue("a", authorId).addValue("f", fromAdmin).addValue("b", body), Long.class));
    }

    /** Marks the other side's messages in a thread as read. */
    public void markThreadRead(long ownerId, LocalDate date, boolean readerIsAdmin) {
        String where = date == null ? "entry_date is null" : "entry_date = :d";
        db.update("update pulse_comments set read_at = now() where owner_id = :o and " + where
                        + " and from_admin = :f and read_at is null",
                p().addValue("o", ownerId).addValue("d", date).addValue("f", !readerIsAdmin));
    }

    /** Unread admin messages for an employee. */
    public int unreadForUser(long userId) {
        return count("select count(*) from pulse_comments where owner_id = :o and from_admin and read_at is null", p().addValue("o", userId));
    }

    /** Unread employee messages waiting for admins, per employee. */
    public Map<Long, Integer> unreadForAdmins() {
        Map<Long, Integer> m = new HashMap<>();
        db.query("select owner_id, count(*) from pulse_comments where not from_admin and read_at is null group by owner_id", p(),
                rs -> { m.put(rs.getLong(1), rs.getInt(2)); });
        return m;
    }

    public List<InboxThread> threads() {
        return db.query("""
                with last as (
                  select distinct on (owner_id, coalesce(entry_date, date '1900-01-01')) owner_id, entry_date, body, created_at, from_admin
                  from pulse_comments order by owner_id, coalesce(entry_date, date '1900-01-01'), id desc),
                unread as (
                  select owner_id, coalesce(entry_date, date '1900-01-01') k, count(*) n from pulse_comments
                  where not from_admin and read_at is null group by 1, 2)
                select l.entry_date, l.body, l.created_at, l.from_admin, coalesce(r.n, 0) unread, %s
                from last l join users u on u.id = l.owner_id
                left join unread r on r.owner_id = l.owner_id and r.k = coalesce(l.entry_date, date '1900-01-01')
                order by (coalesce(r.n, 0) > 0) desc, l.created_at desc limit 200""".formatted(USER_COLS), p(),
                (rs, i) -> new InboxThread(new Person(rs.getLong(6), rs.getString(7), rs.getString(8), rs.getString(9), rs.getString(10), rs.getString(11), rs.getString(12)),
                        date(rs, "entry_date"), rs.getString("body"), inst(rs, "created_at"), rs.getBoolean("from_admin"), rs.getInt("unread")));
    }

    // ---------- groups ----------
    public List<GroupRef> groupsOf(long userId) {
        return db.query("select g.id, g.name, g.color from pulse_groups g join pulse_group_members m on m.group_id = g.id where m.user_id = :u order by g.name",
                p().addValue("u", userId), (rs, i) -> new GroupRef(rs.getLong(1), rs.getString(2), rs.getString(3)));
    }

    public Map<Long, List<GroupRef>> groupsByUser() {
        Map<Long, List<GroupRef>> m = new HashMap<>();
        db.query("select m.user_id, g.id, g.name, g.color from pulse_groups g join pulse_group_members m on m.group_id = g.id order by g.name", p(),
                rs -> { m.computeIfAbsent(rs.getLong(1), k -> new ArrayList<>()).add(new GroupRef(rs.getLong(2), rs.getString(3), rs.getString(4))); });
        return m;
    }

    public List<GroupRes> groups() {
        Map<Long, GroupRes> out = new LinkedHashMap<>();
        db.query("select id, name, description, color from pulse_groups order by name", p(),
                rs -> { out.put(rs.getLong(1), new GroupRes(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), new ArrayList<>())); });
        db.query("select m.group_id, " + USER_COLS + " from pulse_group_members m join users u on u.id = m.user_id order by u.full_name", p(),
                rs -> {
                    GroupRes g = out.get(rs.getLong(1));
                    if (g != null) g.members().add(new Person(rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7), rs.getString(8)));
                });
        return new ArrayList<>(out.values());
    }

    public Optional<GroupRes> group(long id) { return groups().stream().filter(g -> g.id() == id).findFirst(); }

    public long createGroup(GroupReq r, long by) {
        return Objects.requireNonNull(db.queryForObject("insert into pulse_groups(name, description, color, created_by) values (:n, :d, :c, :b) returning id",
                p().addValue("n", r.name().trim()).addValue("d", r.description()).addValue("c", r.color() == null ? "#077BB1" : r.color()).addValue("b", by), Long.class));
    }

    public void updateGroup(long id, GroupReq r) {
        db.update("update pulse_groups set name = :n, description = :d, color = coalesce(:c, color) where id = :id",
                p().addValue("id", id).addValue("n", r.name().trim()).addValue("d", r.description()).addValue("c", r.color()));
    }

    public void setMembers(long groupId, Collection<Long> userIds) {
        db.update("delete from pulse_group_members where group_id = :g", p().addValue("g", groupId));
        for (Long u : new LinkedHashSet<>(userIds))
            db.update("insert into pulse_group_members(group_id, user_id) values (:g, :u) on conflict do nothing", p().addValue("g", groupId).addValue("u", u));
    }

    public void deleteGroup(long id) { db.update("delete from pulse_groups where id = :id", p().addValue("id", id)); }

    public boolean groupNameTaken(String name, Long exceptId) {
        return count("select count(*) from pulse_groups where lower(name) = lower(:n) and (cast(:x as bigint) is null or id <> :x)",
                p().addValue("n", name.trim()).addValue("x", exceptId)) > 0;
    }

    // ---------- notifications ----------
    public void notify(Collection<Long> userIds, String type, String title, String body, String link) {
        for (Long u : userIds)
            db.update("insert into pulse_notifications(user_id, type, title, body, link) values (:u, :t, :ti, :b, :l)",
                    p().addValue("u", u).addValue("t", type).addValue("ti", cut(title, 160)).addValue("b", cut(body, 300)).addValue("l", link));
    }

    /** Unread ones stay until seen; read ones disappear 24 hours after they were read. */
    public List<Notification> notifications(long userId) {
        return db.query("""
                select id, type, title, body, link, created_at, read_at from pulse_notifications
                where user_id = :u and (read_at is null or read_at > now() - interval '24 hours') order by id desc limit 100""",
                p().addValue("u", userId), (rs, i) -> new Notification(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getString(5), inst(rs, "created_at"), rs.getTimestamp("read_at") != null));
    }

    public int unreadNotifications(long userId) {
        return count("select count(*) from pulse_notifications where user_id = :u and read_at is null", p().addValue("u", userId));
    }

    public void readAllNotifications(long userId) {
        db.update("update pulse_notifications set read_at = now() where user_id = :u and read_at is null", p().addValue("u", userId));
    }

    public int purgeOldNotifications() {
        return db.update("delete from pulse_notifications where read_at < now() - interval '24 hours'", p());
    }

    // ---------- settings & job log ----------
    public Map<String, String> settings() {
        Map<String, String> m = new HashMap<>();
        db.query("select key, value from pulse_settings", p(), rs -> { m.put(rs.getString(1), rs.getString(2)); });
        return m;
    }

    public void setSetting(String key, String value) {
        db.update("insert into pulse_settings(key, value) values (:k, :v) on conflict (key) do update set value = excluded.value",
                p().addValue("k", key).addValue("v", value));
    }

    /** Returns true only the first time a job runs for a key (for example a date). */
    public boolean claimJob(String job, String key) {
        return db.update("insert into job_log(job, run_key) values (:j, :k) on conflict do nothing", p().addValue("j", job).addValue("k", key)) == 1;
    }

    public void releaseJob(String job, String key) {
        db.update("delete from job_log where job = :j and run_key = :k", p().addValue("j", job).addValue("k", key));
    }

    private int count(String sql, MapSqlParameterSource ps) {
        Integer n = db.queryForObject(sql, ps, Integer.class);
        return n == null ? 0 : n;
    }

    static String cut(String s, int max) { return s == null ? null : s.length() <= max ? s : s.substring(0, max - 1) + "…"; }
}
