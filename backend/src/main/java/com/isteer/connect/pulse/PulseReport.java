package com.isteer.connect.pulse;

import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.service.MailService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/** The weekly email to admins: team rate, each person's week, challenges raised, plus a CSV of all entries. */
@Component
@RequiredArgsConstructor
public class PulseReport {
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
    private final PulseAdminService admin;
    private final PulseStore store;
    private final MailService mail;
    private final PulseNotify notify;

    /** Builds and sends the report for [from, to]. Returns the number of recipients. */
    public int send(LocalDate from, LocalDate to, List<String> recipients) {
        if (recipients.isEmpty()) return 0;
        Insights in = admin.insights(null, from, to);
        String period = D.format(from) + " – " + D.format(to);
        String subject = "iSteer Pulse weekly report · " + period;
        String html = html(in, period);
        String text = text(in, period);
        byte[] csv = admin.exportCsv(null, from, to).getBytes(StandardCharsets.UTF_8);
        mail.sendHtml(recipients, subject, html, text,
                List.of(new MailService.Attachment("pulse-" + from + "-to-" + to + ".csv", "text/csv", csv)));
        return recipients.size();
    }

    public List<String> recipients() {
        String r = admin.settings().reportRecipients();
        if (r == null || r.isBlank()) return store.admins().stream().map(PulseStore.UserRow::email).toList();
        return Arrays.stream(r.split("[,;\\s]+")).map(String::trim).filter(s -> !s.isEmpty()).distinct().toList();
    }

    String html(Insights in, String period) {
        StringBuilder rows = new StringBuilder();
        List<PersonRow> people = new ArrayList<>(in.people());
        people.sort(Comparator.comparing((PersonRow p) -> p.range().rate() == null ? 101.0 : p.range().rate()).thenComparing(p -> p.person().name()));
        for (PersonRow p : people) {
            var s = p.range();
            String rate = s.rate() == null ? "–" : fmt(s.rate()) + "%";
            String color = s.rate() == null ? "#6B7884" : s.rate() >= 90 ? "#14804A" : s.rate() >= 70 ? "#B7791F" : "#C53030";
            String groups = p.groups().stream().map(GroupRef::name).collect(Collectors.joining(", "));
            rows.append("""
                <tr>
                  <td style="padding:10px 12px;border-bottom:1px solid #E6ECF0"><a href="%s" style="color:#0F2533;text-decoration:none;font-weight:600">%s</a>
                    <div style="font-size:12px;color:#6B7884">%s</div></td>
                  <td style="padding:10px 12px;border-bottom:1px solid #E6ECF0;text-align:center">%d / %d</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #E6ECF0;text-align:center;font-weight:700;color:%s">%s</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #E6ECF0;text-align:center">%s</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #E6ECF0;text-align:center">%s</td>
                </tr>""".formatted(notify.adminUrl("/people/" + p.person().id()), esc(p.person().name()), esc(groups),
                    s.submitted(), s.expected(), color, rate, s.missed() == 0 ? "–" : String.valueOf(s.missed()),
                    (s.leave() == 0 ? "" : s.leave() + " leave") + (s.leave() > 0 && s.extra() > 0 ? " · " : "") + (s.extra() == 0 ? "" : s.extra() + " weekend")));
        }
        StringBuilder ch = new StringBuilder();
        for (Challenge c : in.challenges().stream().limit(25).toList())
            ch.append("""
                <li style="margin:0 0 10px"><b>%s</b> <span style="color:#6B7884">· %s</span><br>%s</li>""".formatted(
                    esc(c.person().name()), PulseText.day(c.date()), esc(c.text()).replace("\n", "<br>")));
        String rate = in.rate() == null ? "–" : fmt(in.rate()) + "%";
        return """
            <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:720px;margin:0 auto;padding:28px 20px;color:#0F2533">
              <div style="font-size:13px;letter-spacing:.12em;color:#077BB1;font-weight:700">ISTEER PULSE · WEEKLY REPORT</div>
              <h1 style="font-size:24px;margin:6px 0 18px">%s</h1>
              <table role="presentation" style="width:100%%;border-collapse:separate;border-spacing:10px 0;margin:0 -10px 22px">
                <tr>%s%s%s%s</tr>
              </table>
              <h2 style="font-size:16px;margin:0 0 8px">People</h2>
              <table style="width:100%%;border-collapse:collapse;font-size:14px">
                <tr style="background:#F2F7FA;color:#4A5A68;font-size:12px;text-transform:uppercase;letter-spacing:.05em">
                  <th style="padding:9px 12px;text-align:left">Name</th><th style="padding:9px 12px">Submitted</th>
                  <th style="padding:9px 12px">Rate</th><th style="padding:9px 12px">Missed</th><th style="padding:9px 12px">Other</th></tr>
                %s
              </table>
              <h2 style="font-size:16px;margin:26px 0 8px">Challenges raised (%d)</h2>
              %s
              <p style="margin:26px 0 0"><a href="%s" style="background:#077BB1;color:#fff;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:600">Open the dashboard</a></p>
              <p style="font-size:12px;color:#6B7884;margin:22px 0 0">All entries for the week are attached as a CSV file (opens in Excel). Weekends and holidays are not counted as missed.</p>
            </div>""".formatted(period,
                kpi("Submission rate", rate), kpi("Updates", String.valueOf(in.entries())), kpi("People", String.valueOf(in.participants())),
                kpi("Challenges", String.valueOf(in.challenges().size())),
                rows.length() == 0 ? "<tr><td colspan=5 style=\"padding:12px;color:#6B7884\">No one is taking part yet.</td></tr>" : rows,
                in.challenges().size(),
                ch.length() == 0 ? "<p style=\"color:#6B7884;margin:0\">None this week.</p>" : "<ul style=\"padding-left:18px;margin:0;font-size:14px\">" + ch + "</ul>",
                notify.adminUrl("/"));
    }

    String text(Insights in, String period) {
        StringBuilder sb = new StringBuilder("iSteer Pulse weekly report, " + period + "\n\n");
        sb.append("Submission rate: ").append(in.rate() == null ? "–" : fmt(in.rate()) + "%").append("\nUpdates: ").append(in.entries()).append("\n\n");
        for (PersonRow p : in.people())
            sb.append("- ").append(p.person().name()).append(": ").append(p.range().submitted()).append("/").append(p.range().expected()).append('\n');
        sb.append("\nOpen the dashboard: ").append(notify.adminUrl("/")).append('\n');
        return sb.toString();
    }

    private static String kpi(String label, String value) {
        return """
            <td style="background:#F2F7FA;border-radius:12px;padding:14px 16px;width:25%%">
              <div style="font-size:12px;color:#4A5A68">%s</div><div style="font-size:22px;font-weight:800;margin-top:2px">%s</div></td>""".formatted(label, value);
    }

    private static String esc(String s) { return s == null ? "" : HtmlUtils.htmlEscape(s); }
    private static String fmt(double d) { return d == Math.floor(d) ? String.valueOf((int) d) : String.valueOf(d); }
}
