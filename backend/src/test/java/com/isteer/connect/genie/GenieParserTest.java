package com.isteer.connect.genie;

import org.junit.jupiter.api.Test;

import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class GenieParserTest {
    static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    // Monday 22 Dec 2026, 11:00 IST
    static final ZonedDateTime NOW = ZonedDateTime.of(2026, 12, 22, 11, 0, 0, 0, IST);
    static final List<GenieParser.Target> C = List.of(
            new GenieParser.Target(1L, "SOIE", "soie"),
            new GenieParser.Target(2L, "Design Team", "design-team"),
            new GenieParser.Target(3L, "Workato Builders", "workato-builders"),
            new GenieParser.Target(4L, "Cricket Club", "cricket-club"));

    GenieParser.Result p(String s) { return GenieParser.parse(s, C, NOW, "Murari"); }

    @Test void meetingTodayHalfPastThree() {
        var r = p("schedule a meeting at 3:30 today in SOIE");
        assertEquals(GenieParser.Intent.EVENT, r.intent());
        assertEquals(1L, r.community().id());
        assertEquals(LocalDate.of(2026, 12, 22), r.date());
        assertEquals(LocalTime.of(15, 30), r.time());
        assertTrue(r.missing().isEmpty(), r.missing().toString());
        assertTrue(r.body().contains("today at 3:30 PM"), r.body());
    }

    @Test void meetingOnDec24th() {
        var r = p("Schedule a meeting on Dec 24th 10:30 am in SOIE about the release plan");
        assertEquals(LocalDate.of(2026, 12, 24), r.date());
        assertEquals(LocalTime.of(10, 30), r.time());
        assertEquals("Release plan", r.title());
        assertEquals(1L, r.community().id());
    }

    @Test void compactTimeAndWeekday() {
        var r = p("design team sync at 330 on friday");
        assertEquals(2L, r.community().id());
        assertEquals(LocalTime.of(15, 30), r.time());
        assertEquals(DayOfWeek.FRIDAY, r.date().getDayOfWeek());
    }

    @Test void numericDateDayFirst() {
        var r = p("workato builders demo 5/1 at 11 am in room 4B");
        assertEquals(3L, r.community().id());
        assertEquals(LocalDate.of(2027, 1, 5), r.date());
        assertEquals(LocalTime.of(11, 0), r.time());
        assertEquals("4B", r.place());
    }

    @Test void messageNotEvent() {
        var r = p("tell the cricket club that practice is cancelled");
        assertEquals(GenieParser.Intent.MESSAGE, r.intent());
        assertEquals(4L, r.community().id());
        assertEquals("Practice is cancelled.", r.body());
    }

    @Test void pastTimeMovesToTomorrow() {
        var r = p("call with SOIE at 9 am");
        assertEquals(LocalDate.of(2026, 12, 23), r.date());
        assertEquals(LocalTime.of(9, 0), r.time());
    }

    @Test void noRepeatedKindWord() {
        var r = p("schedule a meeting at 3:30 tomorrow about the quarterly demo in SOIE");
        assertTrue(r.body().contains("We have a quarterly demo tomorrow at 3:30 PM"), r.body());
    }

    @Test void missingPieces() {
        var r = p("set up a meeting");
        assertTrue(r.missing().contains("community"));
        assertTrue(r.missing().contains("time"));
    }

    @Test void onlinePlaceAndTypo() {
        var r = p("workato buildrs meeting tomorrow 4pm on google meet");
        assertEquals(3L, r.community().id());
        assertEquals("Google Meet", r.place());
        assertEquals(LocalTime.of(16, 0), r.time());
    }
}
