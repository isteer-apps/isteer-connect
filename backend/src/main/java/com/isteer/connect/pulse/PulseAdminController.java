package com.isteer.connect.pulse;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.security.Me;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/** Admin side of iSteer Pulse. Every call checks that the caller is a Pulse admin. */
@RestController
@RequestMapping("/api/pulse/admin")
@RequiredArgsConstructor
public class PulseAdminController {
    private final PulseAdminService admin;
    private final PulseClock clock;

    private PulseStore.UserRow me() { return admin.requireAdmin(Me.id()); }

    private LocalDate[] range(LocalDate from, LocalDate to) {
        LocalDate t = to == null ? clock.today() : to;
        LocalDate f = from == null ? t.minusDays(29) : from;
        if (f.isAfter(t)) throw ApiException.badRequest("The start date must be before the end date.");
        if (ChronoUnit.DAYS.between(f, t) > 400) throw ApiException.badRequest("Please choose a range of at most 400 days.");
        return new LocalDate[]{f, t};
    }

    @GetMapping("/me")
    public Map<String, Object> whoAmI() {
        var u = me();
        return Map.of("user", u.person(), "today", clock.today(), "now", clock.now());
    }

    @GetMapping("/overview")
    public Overview overview(@RequestParam(required = false) Long group,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        me();
        var r = range(from, to);
        return admin.overview(group, r[0], r[1]);
    }

    @GetMapping("/people")
    public List<PersonRow> people(@RequestParam(required = false) Long group,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                  @RequestParam(defaultValue = "false") boolean all) {
        me();
        var r = range(from, to);
        return admin.people(group, r[0], r[1], all);
    }

    @GetMapping("/people/{id}")
    public PersonDetail person(@PathVariable long id, @RequestParam(required = false) String month) {
        me();
        return admin.person(id, month == null ? YearMonth.from(clock.today()) : YearMonth.parse(month));
    }

    @PatchMapping("/people/{id}")
    public ResponseEntity<Void> patchPerson(@PathVariable long id, @RequestBody PersonPatch p) {
        me();
        admin.patchPerson(id, p);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/people/{id}/days/{date}")
    public AdminDayRes day(@PathVariable long id, @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        me();
        return admin.day(id, date);
    }

    @GetMapping("/people/{id}/messages")
    public ThreadRes messages(@PathVariable long id, @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        me();
        return admin.thread(id, date);
    }

    @PostMapping("/people/{id}/comments")
    public Comment comment(@PathVariable long id, @Valid @RequestBody AdminCommentReq r) { return admin.comment(me(), id, r); }

    @GetMapping("/inbox")
    public List<PulseDto.InboxThread> inbox() { me(); return admin.inbox(); }

    @GetMapping("/insights")
    public Insights insights(@RequestParam(required = false) Long group,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        me();
        var r = range(from, to);
        return admin.insights(group, r[0], r[1]);
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@RequestParam(required = false) Long group,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        me();
        var r = range(from, to);
        byte[] body = admin.exportCsv(group, r[0], r[1]).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pulse-" + r[0] + "-to-" + r[1] + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8)).body(body);
    }

    @GetMapping("/groups")
    public List<GroupRes> groups() { me(); return admin.groups(); }

    @PostMapping("/groups")
    public GroupRes createGroup(@Valid @RequestBody GroupReq r) { return admin.createGroup(me(), r); }

    @PutMapping("/groups/{id}")
    public GroupRes updateGroup(@PathVariable long id, @Valid @RequestBody GroupReq r) { me(); return admin.updateGroup(id, r); }

    @DeleteMapping("/groups/{id}")
    public ResponseEntity<Void> deleteGroup(@PathVariable long id) {
        me();
        admin.deleteGroup(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admins")
    public List<Person> admins() { me(); return admin.admins(); }

    @PostMapping("/admins")
    public Person addAdmin(@Valid @RequestBody EmailReq r) { me(); return admin.addAdmin(r.email()); }

    @DeleteMapping("/admins/{id}")
    public ResponseEntity<Void> removeAdmin(@PathVariable long id) {
        admin.removeAdmin(me(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/holidays")
    public List<Holiday> holidays(@RequestParam(required = false) Integer year) {
        me();
        return admin.holidays(year == null ? clock.today().getYear() : year);
    }

    @PostMapping("/holidays")
    public ResponseEntity<Void> addHoliday(@Valid @RequestBody HolidayReq r) {
        me();
        admin.addHoliday(r);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/holidays/{date}")
    public ResponseEntity<Void> deleteHoliday(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        me();
        admin.deleteHoliday(date);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/settings")
    public Settings settings() { me(); return admin.settings(); }

    @PutMapping("/settings")
    public Settings saveSettings(@Valid @RequestBody Settings s) { me(); return admin.saveSettings(s); }
}
