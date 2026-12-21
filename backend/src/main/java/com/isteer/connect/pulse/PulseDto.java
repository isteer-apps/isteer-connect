package com.isteer.connect.pulse;

import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Request and response shapes for the iSteer Pulse API (/api/pulse/**). */
public final class PulseDto {
    private PulseDto() {}

    // ---------- common ----------
    public record Person(long id, String name, String email, String username, String avatarUrl, String designation, String team) {}
    public record GroupRef(long id, String name, String color) {}
    public record Entry(LocalDate date, String kind, String activity, String progress, String outcome, String challenges,
                        Instant submittedAt, Instant updatedAt, int editCount, Instant editableUntil, boolean editable) {}
    public record Comment(long id, LocalDate date, Person author, boolean fromAdmin, String body, Instant createdAt, boolean read) {}
    public record DayCell(LocalDate date, String status, String preview) {}
    public record Holiday(LocalDate date, String name) {}
    public record Notification(long id, String type, String title, String body, String link, Instant createdAt, boolean read) {}
    public record Point(LocalDate date, int expected, int submitted, Double rate) {}

    // ---------- auth ----------
    public record StartReq(@NotBlank @Email @Size(max = 254) String email) {}
    public record VerifyReq(@NotBlank @Email String email, @NotBlank @Pattern(regexp = "\\d{6}") String code,
                            @Pattern(regexp = "user|admin") String app) {}
    public record CompleteReq(@NotBlank String signupToken, @NotBlank @Size(min = 2, max = 80) String fullName,
                              @Pattern(regexp = "user|admin") String app) {}
    /** Either tokens (signed in) or newUser=true with a signupToken to finish with a name. */
    public record AuthRes(String accessToken, String refreshToken, Person user, boolean admin,
                          boolean newUser, String signupToken, String suggestedName) {}

    // ---------- employee app ----------
    public record EntryReq(@NotBlank(message = "Activity is required.") @Size(max = 4000) String activity,
                           @Size(max = 4000) String progress, @Size(max = 4000) String outcome, @Size(max = 4000) String challenges) {}
    public record LeaveReq(@NotNull LocalDate date) {}
    public record CommentReq(LocalDate date, @NotBlank @Size(max = 2000) String body) {}
    public record Stats(int expected, int submitted, int missed, int extra, int leave, int streak, Double rate) {}
    public record MeRes(Person user, boolean admin, boolean active, LocalDate start, LocalDate today, Instant now, Instant deadline,
                        boolean todayIsWeekend, Holiday todayHoliday, Entry todayEntry, Stats last30, Stats thisWeek,
                        List<GroupRef> groups, int unreadNotifications, int unreadMessages, String adminUrl) {}
    public record CalendarRes(String month, LocalDate today, LocalDate start, List<DayCell> days, List<Holiday> holidays, Stats stats) {}
    public record DayRes(LocalDate date, String status, Entry entry, List<Comment> comments, Holiday holiday) {}

    // ---------- admin app ----------
    public record PersonRow(Person person, List<GroupRef> groups, boolean active, LocalDate start, boolean admin,
                            Stats range, List<DayCell> week, Instant lastSubmittedAt, int unreadMessages) {}
    public record TodayBlock(LocalDate date, boolean workday, String note, int expected,
                             List<Submitted> submitted, List<Person> pending, List<Person> onLeave) {}
    public record Submitted(Person person, Instant at, String preview) {}
    public record Challenge(Person person, LocalDate date, String text) {}
    public record Keyword(String word, int count) {}
    public record Overview(LocalDate today, LocalDate from, LocalDate to, int participants, TodayBlock todayBlock,
                           Double rate, Double previousRate, int entries, int challengesCount, int unreadMessages,
                           List<Point> series, List<Challenge> recentChallenges, List<PersonRow> needsAttention) {}
    public record Insights(LocalDate from, LocalDate to, int participants, Double rate, int entries, int extraDays, int leaveDays,
                           List<Point> series, List<PersonRow> people, List<Challenge> challenges, List<Keyword> keywords,
                           List<GroupStat> groups) {}
    public record GroupStat(GroupRef group, int members, Double rate, int entries) {}
    public record WeekPoint(LocalDate weekStart, int expected, int submitted, Double rate) {}
    public record PersonDetail(PersonRow row, String month, List<DayCell> days, List<Entry> entries, List<Holiday> holidays,
                               Stats last30, Stats allTime, List<WeekPoint> weeks) {}
    public record AdminDayRes(Person person, LocalDate date, String status, Entry entry, List<Comment> comments, Holiday holiday) {}
    public record InboxThread(Person owner, LocalDate date, String lastBody, Instant lastAt, boolean lastFromAdmin, int unread) {}
    public record ThreadRes(Person owner, LocalDate date, List<Comment> comments) {}
    public record GroupRes(long id, String name, String description, String color, List<Person> members) {}
    public record GroupReq(@NotBlank @Size(max = 60) String name, @Size(max = 200) String description,
                           @Pattern(regexp = "#[0-9A-Fa-f]{6}") String color, List<Long> memberIds) {}
    public record PersonPatch(Boolean active, LocalDate start) {}
    public record AdminCommentReq(LocalDate date, @NotBlank @Size(max = 2000) String body) {}
    public record HolidayReq(@NotNull LocalDate date, @NotBlank @Size(max = 80) String name) {}
    public record EmailReq(@NotBlank @Email String email) {}
    public record Settings(@Size(max = 1000) String reportRecipients,
                           @Pattern(regexp = "MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY") String reportDay,
                           @Min(0) @Max(23) Integer reportHour, Boolean reminderEnabled, @Min(12) @Max(23) Integer reminderHour) {}
}
