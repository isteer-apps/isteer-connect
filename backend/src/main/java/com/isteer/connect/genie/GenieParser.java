package com.isteer.connect.genie;

import java.time.*;
import java.time.format.TextStyle;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Genie's brain: a small, free, rule-based reader for requests like
 * "schedule a meeting at 3:30 today in SOIE about the release" or
 * "tell the design team lunch is at 1 pm on Dec 24th".
 * <p>
 * It has no outside calls and no state, so it is cheap and easy to test.
 * It only drafts. The person always checks and confirms before anything is sent.
 */
public final class GenieParser {

    public enum Intent { EVENT, MESSAGE }

    /** A community the person can post in. */
    public record Target(Long id, String name, String slug) {}

    public record Result(Intent intent, Target community, LocalDate date, LocalTime time, Instant eventAt,
                         String topic, String place, String title, String body, List<String> missing,
                         List<Target> otherMatches) {}

    private static final Set<String> EVENT_WORDS = Set.of("meeting", "meet", "call", "sync", "standup", "stand-up", "huddle",
            "event", "session", "workshop", "townhall", "town hall", "review", "demo", "training", "catch up", "catchup",
            "discussion", "schedule", "lunch", "party", "celebration", "interview", "webinar");
    private static final Set<String> MESSAGE_WORDS = Set.of("tell", "say", "message", "announce", "inform", "remind", "post", "send", "let");
    private static final Set<String> STOP = Set.of("the", "a", "an", "and", "of", "for", "to", "in", "on", "at", "team", "group",
            "community", "channel", "is", "with", "my", "our", "all", "everyone");
    private static final String[] MONTHS = {"jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"};
    private static final String MONTH_RX = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

    private static final Pattern P_DAY_MONTH = Pattern.compile("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?" + MONTH_RX + "\\b");
    private static final Pattern P_MONTH_DAY = Pattern.compile("\\b" + MONTH_RX + "\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b");
    private static final Pattern P_NUMERIC = Pattern.compile("\\b(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?\\b");
    private static final Pattern P_WEEKDAY = Pattern.compile("\\b(next\\s+|this\\s+|coming\\s+)?(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\\b");
    private static final Pattern P_TIME_COLON = Pattern.compile("\\b(\\d{1,2})[:.](\\d{2})\\s*(a\\.?m\\.?|p\\.?m\\.?)?(?![\\d/])");
    private static final Pattern P_TIME_AMPM = Pattern.compile("\\b(\\d{1,2})\\s*(a\\.?m\\.?|p\\.?m\\.?)(?=\\W|$)");
    private static final Pattern P_TIME_AT = Pattern.compile("\\bat\\s+(\\d{1,4})(?!\\s*(?:st|nd|rd|th|[/:.-]\\d|\\d))\\b(?!\\s*" + MONTH_RX + ")");
    private static final Pattern P_TOPIC = Pattern.compile("\\b(?:about|regarding|re:|on the topic of|to discuss|for discussing|for)\\s+(.+?)(?=\\s+(?:at|on|in|tomorrow|today|tonight|next|this|by|from|with|venue|location|room)\\b|[,.!?]|$)");
    private static final Pattern P_PLACE = Pattern.compile("\\b(?:venue|location|place|room|in room|in the|at the)\\s*[:\\-]?\\s*([a-z0-9][a-z0-9 \\-]{1,40}?)(?=\\s+(?:at|on|about|regarding|for|tomorrow|today|tonight|by)\\b|[,.!?]|$)");
    private static final Pattern P_ONLINE = Pattern.compile("\\b(google meet|gmeet|teams|microsoft teams|zoom|online)\\b");

    private GenieParser() {}

    public static Result parse(String raw, List<Target> communities, ZonedDateTime now, String firstName) {
        String original = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        String text = " " + original.toLowerCase(Locale.ROOT).replace('’', '\'') + " ";

        // 1. Which community?
        List<Scored> scored = new ArrayList<>();
        for (Target t : communities) {
            int s = score(text, t);
            if (s > 0) scored.add(new Scored(t, s));
        }
        scored.sort(Comparator.comparingInt(Scored::score).reversed());
        Target community = scored.isEmpty() ? null : scored.get(0).target();
        List<Target> others = scored.stream().skip(1).limit(3).map(Scored::target).toList();
        // Remove the community's words so they are not mistaken for a topic or place.
        String rest = text;
        if (community != null) rest = stripName(rest, community.name());

        // 2. Date and time.
        LocalDate today = now.toLocalDate();
        DateHit d = date(rest, today);
        TimeHit t = time(d == null ? rest : rest.replace(d.matched(), " "));
        LocalDate date = d == null ? null : d.date();
        LocalTime time = t == null ? null : t.time();
        if (time != null && date == null) {
            date = today;
            if (!time.isAfter(now.toLocalTime())) date = today.plusDays(1); // "at 3:30" after 3:30 means tomorrow
        }

        // 3. What do they want?
        boolean eventish = containsAny(text, EVENT_WORDS);
        boolean messageish = MESSAGE_WORDS.stream().anyMatch(w -> text.contains(" " + w + " "));
        Intent intent = eventish || (time != null && !messageish) ? Intent.EVENT : Intent.MESSAGE;

        String topic = topic(rest);
        String place = place(rest, t, d);
        if (place == null) {
            Matcher m = P_ONLINE.matcher(text);
            if (m.find()) place = pretty(m.group(1));
        }

        Instant eventAt = date != null && time != null ? date.atTime(time).atZone(now.getZone()).toInstant() : null;
        List<String> missing = new ArrayList<>();
        if (community == null) missing.add("community");
        if (intent == Intent.EVENT && time == null) missing.add("time");
        if (eventAt != null && eventAt.isBefore(now.toInstant())) missing.add("future_time");

        String kind = kindWord(text);
        String title = intent == Intent.EVENT ? cap(topic != null ? topic : kind == null ? "Team meeting" : cap(kind)) : null;
        if (title != null && title.length() > 120) title = title.substring(0, 117) + "...";
        String body = intent == Intent.EVENT
                ? eventBody(kind, topic, date, time, place, today, firstName)
                : messageBody(original, community, firstName);
        return new Result(intent, community, date, time, eventAt, topic == null ? null : cap(topic), place, title, body, missing, others);
    }

    // ---------- community match ----------

    private record Scored(Target target, int score) {}

    static int score(String text, Target t) {
        String name = t.name().toLowerCase(Locale.ROOT);
        if (text.contains(" " + name + " ") || text.contains(" " + name + "'s ") || text.contains(" " + name + ",")) return 100 + name.length();
        String slug = t.slug() == null ? "" : t.slug().toLowerCase(Locale.ROOT).replace('-', ' ');
        if (!slug.isBlank() && text.contains(" " + slug + " ")) return 90 + slug.length();
        List<String> words = Arrays.stream(name.split("[^a-z0-9]+")).filter(w -> !w.isBlank() && !STOP.contains(w)).toList();
        if (words.isEmpty()) return 0;
        // Initials ("SOIE" for "School of Innovation and Excellence")
        StringBuilder ini = new StringBuilder();
        for (String w : name.split("[^a-z0-9]+")) if (!w.isBlank() && !Set.of("of", "and", "the", "&").contains(w)) ini.append(w.charAt(0));
        if (ini.length() >= 2 && text.contains(" " + ini + " ")) return 80;
        int hit = 0;
        for (String w : words) {
            if (w.length() < 3) continue;
            if (text.contains(" " + w + " ") || text.contains(" " + w + "s ") || text.contains(" " + w + "'s ")) hit++;
            else if (w.length() >= 5 && fuzzyWord(text, w)) hit++;
        }
        if (hit == 0) return 0;
        return hit * 60 / words.size();
    }

    private static boolean fuzzyWord(String text, String w) {
        for (String token : text.trim().split("[^a-z0-9]+")) {
            if (Math.abs(token.length() - w.length()) <= 1 && token.length() >= 4 && distance(token, w) <= 1) return true;
        }
        return false;
    }

    static int distance(String a, String b) {
        int[] prev = new int[b.length() + 1], cur = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) prev[j] = j;
        for (int i = 1; i <= a.length(); i++) {
            cur[0] = i;
            for (int j = 1; j <= b.length(); j++)
                cur[j] = Math.min(Math.min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1));
            int[] x = prev; prev = cur; cur = x;
        }
        return prev[b.length()];
    }

    private static String stripName(String text, String name) {
        String out = text.replaceAll("(?i)\\b(in|to|for|on|with)?\\s*(the\\s+)?" + Pattern.quote(name.toLowerCase(Locale.ROOT)) + "('s)?(\\s+(community|team|group|channel))?\\b", " ");
        return out.replaceAll("\\s+", " ");
    }

    // ---------- dates ----------

    private record DateHit(LocalDate date, String matched) {}

    static DateHit date(String text, LocalDate today) {
        if (text.contains("day after tomorrow")) return new DateHit(today.plusDays(2), "day after tomorrow");
        if (text.contains("tomorrow") || text.contains("tmrw") || text.contains("tmr ")) return new DateHit(today.plusDays(1), "tomorrow");
        if (text.contains("today") || text.contains("tonight") || text.contains("this evening") || text.contains("this afternoon"))
            return new DateHit(today, "today");
        Matcher m = P_DAY_MONTH.matcher(text);
        if (m.find()) { LocalDate d = dm(Integer.parseInt(m.group(1)), month(m.group(2)), null, today); if (d != null) return new DateHit(d, m.group()); }
        m = P_MONTH_DAY.matcher(text);
        if (m.find()) { LocalDate d = dm(Integer.parseInt(m.group(2)), month(m.group(1)), null, today); if (d != null) return new DateHit(d, m.group()); }
        m = P_NUMERIC.matcher(text);
        if (m.find()) {
            Integer y = m.group(3) == null ? null : Integer.parseInt(m.group(3));
            if (y != null && y < 100) y += 2000;
            LocalDate d = dm(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), y, today); // Indian order: day/month
            if (d != null) return new DateHit(d, m.group());
        }
        m = P_WEEKDAY.matcher(text);
        if (m.find()) {
            DayOfWeek dow = weekday(m.group(2));
            int ahead = (dow.getValue() - today.getDayOfWeek().getValue() + 7) % 7;
            if (m.group(1) != null && m.group(1).trim().equals("next") && ahead == 0) ahead = 7;
            if (ahead == 0 && m.group(1) == null) ahead = 0; // "on friday" said on a friday means today
            return new DateHit(today.plusDays(ahead), m.group());
        }
        return null;
    }

    private static LocalDate dm(int day, int month, Integer year, LocalDate today) {
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        int y = year != null ? year : today.getYear();
        try {
            LocalDate d = LocalDate.of(y, month, day);
            if (year == null && d.isBefore(today)) d = d.plusYears(1);
            return d;
        } catch (DateTimeException e) { return null; }
    }

    private static int month(String s) {
        String k = s.substring(0, 3);
        for (int i = 0; i < 12; i++) if (MONTHS[i].equals(k)) return i + 1;
        return 0;
    }

    private static DayOfWeek weekday(String s) {
        return switch (s.substring(0, 3)) {
            case "mon" -> DayOfWeek.MONDAY; case "tue" -> DayOfWeek.TUESDAY; case "wed" -> DayOfWeek.WEDNESDAY;
            case "thu" -> DayOfWeek.THURSDAY; case "fri" -> DayOfWeek.FRIDAY; case "sat" -> DayOfWeek.SATURDAY;
            default -> DayOfWeek.SUNDAY;
        };
    }

    // ---------- times ----------

    private record TimeHit(LocalTime time, String matched) {}

    static TimeHit time(String text) {
        Matcher m = P_TIME_COLON.matcher(text);
        if (m.find()) return hit(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), m.group(3), text, m.group());
        m = P_TIME_AMPM.matcher(text);
        if (m.find()) return hit(Integer.parseInt(m.group(1)), 0, m.group(2), text, m.group());
        m = P_TIME_AT.matcher(text);
        if (m.find()) {
            String n = m.group(1);
            if (n.length() <= 2) return hit(Integer.parseInt(n), 0, null, text, m.group());
            int h = Integer.parseInt(n.substring(0, n.length() - 2)), min = Integer.parseInt(n.substring(n.length() - 2));
            return hit(h, min, null, text, m.group());
        }
        if (text.contains(" noon")) return new TimeHit(LocalTime.NOON, "noon");
        return null;
    }

    private static TimeHit hit(int h, int min, String ampm, String text, String matched) {
        if (h > 23 || min > 59) return null;
        if (ampm != null) {
            boolean pm = ampm.startsWith("p");
            if (h > 12) return null;
            if (pm && h != 12) h += 12;
            if (!pm && h == 12) h = 0;
        } else if (h >= 1 && h <= 11) {
            boolean morning = text.contains("morning");
            boolean evening = text.contains("evening") || text.contains("afternoon") || text.contains("tonight") || text.contains("night");
            if (evening || (!morning && h <= 7)) h += 12; // office hours: "at 3" means 3 PM
        }
        return new TimeHit(LocalTime.of(h, min), matched);
    }

    // ---------- topic and place ----------

    static String topic(String text) {
        Matcher m = P_TOPIC.matcher(text);
        while (m.find()) {
            String s = clean(m.group(1));
            if (s == null) continue;
            if (s.matches("(?i)(today|tomorrow|tonight|\\d.*|(the )?(meeting|call|event|session)|everyone|all|us|them|me)")) continue;
            return s;
        }
        return null;
    }

    static String place(String text, TimeHit t, DateHit d) {
        String scan = text;
        if (t != null) scan = scan.replace(t.matched(), " ");
        if (d != null) scan = scan.replace(d.matched(), " ");
        Matcher m = P_PLACE.matcher(scan);
        while (m.find()) {
            String s = clean(m.group(1));
            if (s == null || s.matches("(?i)(morning|evening|afternoon|night|office hours|meeting|call|end of the day)")) continue;
            if (m.group().trim().startsWith("in the") && !s.matches("(?i).*(room|hall|cafeteria|cafe|office|floor|lobby|terrace|boardroom|cabin|lab|bay).*")) continue;
            return pretty(s);
        }
        return null;
    }

    private static String clean(String s) {
        if (s == null) return null;
        s = s.trim().replaceAll("^(the|a|an)\\s+", "").replaceAll("[\\s,.;:!?]+$", "");
        return s.length() < 2 ? null : s;
    }

    private static String kindWord(String text) {
        for (String w : List.of("standup", "stand-up", "town hall", "townhall", "workshop", "training", "webinar", "demo", "review",
                "interview", "lunch", "party", "celebration", "session", "sync", "huddle", "call", "meeting", "event"))
            if (text.contains(" " + w)) return w;
        return null;
    }

    private static boolean containsAny(String text, Set<String> words) {
        for (String w : words) if (text.contains(" " + w + " ") || text.contains(" " + w + "s ") || text.contains(" " + w + ",")) return true;
        return false;
    }

    // ---------- drafts ----------

    private static String eventBody(String kind, String topic, LocalDate date, LocalTime time, String place, LocalDate today, String firstName) {
        StringBuilder b = new StringBuilder("Hi everyone,\n\n");
        String what = kind == null ? "meeting" : kind;
        if (topic != null && topic.toLowerCase(Locale.ROOT).contains(what)) b.append("We have a ").append(topic);   // "a quarterly demo"
        else {
            b.append("We have a ").append(what);
            if (topic != null) b.append(" on ").append(topic);
        }
        if (date != null) b.append(" ").append(when(date, today));
        if (time != null) b.append(" at ").append(clock(time));
        if (place != null) b.append(", ").append(place.matches("(?i)google meet|teams|microsoft teams|zoom|online") ? "on " : "at ").append(place);
        b.append(".\nPlease join on time.");
        if (firstName != null && !firstName.isBlank()) b.append("\n\n— ").append(firstName);
        return b.toString();
    }

    private static String messageBody(String original, Target community, String firstName) {
        String s = original;
        // Drop the instruction part: "tell the design team that ..." -> "..."
        s = s.replaceFirst("(?i)^(hey\\s+)?(genie[,\\s]+)?(please\\s+)?(can you\\s+)?(send( a)? message|message|tell|inform|let|remind|post|announce|say)\\s+", "");
        if (community != null) s = s.replaceFirst("(?i)^(to\\s+|in\\s+)?(the\\s+)?" + Pattern.quote(community.name()) + "('s)?(\\s+(community|team|group|channel))?\\s*", "");
        s = s.replaceFirst("(?i)^(everyone|all|them|the team|team|people)\\s+(know\\s+)?", "");
        s = s.replaceFirst("(?i)^(that|to|about)\\s+", "");
        s = s.trim();
        if (s.isEmpty()) s = original;
        s = Character.toUpperCase(s.charAt(0)) + s.substring(1);
        if (!s.matches("(?s).*[.!?]$")) s += ".";
        return s;
    }

    static String when(LocalDate d, LocalDate today) {
        if (d.equals(today)) return "today";
        if (d.equals(today.plusDays(1))) return "tomorrow";
        String day = d.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH);
        String mon = d.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
        return "on " + day + ", " + d.getDayOfMonth() + " " + mon + (d.getYear() != today.getYear() ? " " + d.getYear() : "");
    }

    static String clock(LocalTime t) {
        int h = t.getHour() % 12 == 0 ? 12 : t.getHour() % 12;
        return h + (t.getMinute() == 0 ? "" : ":" + String.format("%02d", t.getMinute())) + (t.getHour() < 12 ? " AM" : " PM");
    }

    private static String cap(String s) { return s == null || s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1); }

    private static String pretty(String s) {
        if (s.equalsIgnoreCase("gmeet") || s.equalsIgnoreCase("google meet")) return "Google Meet";
        if (s.toLowerCase(Locale.ROOT).contains("teams")) return "Microsoft Teams";
        if (s.equalsIgnoreCase("zoom")) return "Zoom";
        if (s.equalsIgnoreCase("online")) return "Online";
        StringBuilder b = new StringBuilder();
        for (String w : s.split(" ")) if (!w.isEmpty()) b.append(b.length() == 0 ? "" : " ").append(w.length() <= 3 && w.matches("[a-z0-9]+") && w.matches(".*\\d.*") ? w.toUpperCase() : cap(w));
        return b.toString();
    }
}
