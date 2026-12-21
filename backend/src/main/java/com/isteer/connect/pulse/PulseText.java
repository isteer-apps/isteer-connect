package com.isteer.connect.pulse;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;

/** Small text helpers: day names, previews and keyword counts. */
public final class PulseText {
    private PulseText() {}
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH);
    private static final Pattern WORD = Pattern.compile("[a-zA-Z][a-zA-Z0-9+#.-]{2,}");
    private static final Set<String> STOP = Set.of(
            "the", "and", "for", "with", "that", "this", "from", "was", "were", "are", "have", "has", "had", "into",
            "onto", "about", "will", "would", "could", "should", "been", "being", "also", "then", "than", "them", "they", "their",
            "there", "here", "what", "when", "which", "while", "who", "whom", "how", "all", "any", "each", "some", "more",
            "most", "other", "such", "our", "out", "over", "under", "again", "very", "just", "can", "did", "does", "doing",
            "done", "not", "nor", "only", "own", "same", "too", "you", "your", "its", "his", "her", "she", "him",
            "ours", "we", "today", "yesterday", "tomorrow", "worked", "working", "work", "on", "of", "to", "in", "a", "an",
            "is", "it", "as", "at", "by", "be", "or", "completed", "started", "continued", "made", "got", "new", "per",
            "via", "etc", "using", "used", "use");

    public static String day(LocalDate d) { return DAY.format(d); }

    /** First meaningful line, shortened, for lists and calendar tooltips. */
    public static String preview(String text, int max) {
        if (text == null) return null;
        String first = text.strip().lines().map(l -> l.replaceFirst("^\\s*([-*•]|\\d+[.)])\\s*", "").strip())
                .filter(l -> !l.isEmpty()).findFirst().orElse("");
        return first.length() <= max ? first : first.substring(0, max - 1).strip() + "…";
    }

    public static boolean blank(String s) { return s == null || s.isBlank(); }

    public static String clean(String s) {
        if (s == null) return null;
        String t = s.replace("\r\n", "\n").strip();
        return t.isEmpty() ? null : t;
    }

    public static List<PulseDto.Keyword> keywords(Collection<String> texts, int top) {
        Map<String, Integer> counts = new HashMap<>();
        for (String t : texts) {
            if (t == null) continue;
            Set<String> seen = new HashSet<>();               // count each word once per entry
            var m = WORD.matcher(t);
            while (m.find()) {
                String w = m.group().toLowerCase(Locale.ROOT).replaceAll("[.-]+$", "");
                if (w.length() < 3 || STOP.contains(w) || !seen.add(w)) continue;
                counts.merge(w, 1, Integer::sum);
            }
        }
        return counts.entrySet().stream().filter(e -> e.getValue() > 1)
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(top).map(e -> new PulseDto.Keyword(e.getKey(), e.getValue())).toList();
    }
}
