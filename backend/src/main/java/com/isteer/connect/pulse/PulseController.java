package com.isteer.connect.pulse;

import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.security.Me;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** Employee side of iSteer Pulse. */
@RestController
@RequestMapping("/api/pulse")
@RequiredArgsConstructor
public class PulseController {
    private final PulseService pulse;
    private final PulseClock clock;

    @GetMapping("/me")
    public MeRes me() { return pulse.me(Me.id()); }

    @PutMapping("/today")
    public Entry saveToday(@Valid @RequestBody EntryReq r) { return pulse.saveToday(Me.id(), r); }

    @PostMapping("/leave")
    public ResponseEntity<Void> leave(@Valid @RequestBody LeaveReq r) {
        pulse.markLeave(Me.id(), r.date());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/leave/{date}")
    public ResponseEntity<Void> cancelLeave(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        pulse.cancelLeave(Me.id(), date);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/calendar")
    public CalendarRes calendar(@RequestParam(required = false) String month) {
        return pulse.calendar(Me.id(), month == null ? YearMonth.from(clock.today()) : YearMonth.parse(month));
    }

    @GetMapping("/days/{date}")
    public DayRes day(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) { return pulse.day(Me.id(), date); }

    @GetMapping("/messages")
    public List<Comment> messages() { return pulse.messages(Me.id()); }

    @PostMapping("/comments")
    public Comment comment(@Valid @RequestBody CommentReq r) { return pulse.comment(Me.id(), r); }

    @GetMapping("/notifications")
    public List<Notification> notifications() { return pulse.notifications(Me.id()); }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Void> readAll() {
        pulse.readNotifications(Me.id());
        return ResponseEntity.noContent().build();
    }
}
