package com.isteer.connect.service;

import com.isteer.connect.config.AppProperties;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class MailService {
    private final ObjectProvider<JavaMailSender> sender;
    private final MailProperties mailProps;
    private final AppProperties props;

    public boolean configured() { return mailProps.getHost() != null && !mailProps.getHost().isBlank(); }

    public void sendOtp(String to, String code, com.isteer.connect.domain.Enums.OtpPurpose purpose) {
        boolean reset = purpose == com.isteer.connect.domain.Enums.OtpPurpose.RESET;
        boolean login = purpose == com.isteer.connect.domain.Enums.OtpPurpose.LOGIN;
        String subject = reset ? "Reset your " + props.name() + " password: " + code
                : login ? "Your " + props.name() + " sign-in code: " + code
                : "Your " + props.name() + " verification code: " + code;
        String intro = reset ? "Use this code to reset your password." : login ? "Use this code to sign in." : "Use this code to finish creating your account.";
        String html = """
            <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#0F2533">
              <div style="font-size:22px;font-weight:800;color:#077BB1;margin-bottom:24px">%s</div>
              <p style="font-size:15px;margin:0 0 18px">%s</p>
              <div style="font-size:34px;font-weight:800;letter-spacing:10px;background:#E8F4FA;border-radius:12px;padding:16px 0;text-align:center;color:#0A5680">%s</div>
              <p style="font-size:13px;color:#4A5A68;margin:18px 0 0">The code expires in %d minutes. If you didn't ask for it, you can ignore this email.</p>
              <p style="font-size:12px;color:#6B7884;margin:28px 0 0;letter-spacing:.08em">LINKING EXPERTISE. LEADING SUCCESS.</p>
            </div>""".formatted(HtmlUtils.htmlEscape(props.name()), intro, code, props.otp().minutesValid());
        send(to, subject, html, "%s %s\n\nCode: %s\n\nIt expires in %d minutes.".formatted(props.name(), intro, code, props.otp().minutesValid()));
    }

    public record Attachment(String filename, String contentType, byte[] data) {}

    /** Sends an HTML email to one or more people, with optional attachments. */
    public void sendHtml(java.util.List<String> to, String subject, String html, String text, java.util.List<Attachment> attachments) {
        if (to == null || to.isEmpty()) return;
        if (!configured()) {
            log.warn("SMTP is not configured; email '{}' to {} not sent.", subject, to);
            return;
        }
        try {
            JavaMailSender s = sender.getObject();
            MimeMessage msg = s.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(props.mail().from());
            h.setTo(to.toArray(String[]::new));
            h.setSubject(subject);
            h.setText(text, html);
            if (attachments != null) for (Attachment a : attachments)
                h.addAttachment(a.filename(), new org.springframework.core.io.ByteArrayResource(a.data()), a.contentType());
            s.send(msg);
        } catch (Exception e) {
            log.error("Failed to send email '{}': {}", subject, e.getMessage());
            throw new IllegalStateException("We couldn't send the email right now.");
        }
    }

    private void send(String to, String subject, String html, String text) {
        if (!configured()) {
            log.warn("SMTP is not configured; email to {} not sent. Subject: {}", to, subject);
            return;
        }
        try {
            JavaMailSender s = sender.getObject();
            MimeMessage msg = s.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, "UTF-8");
            h.setFrom(props.mail().from());
            h.setTo(to);
            h.setSubject(subject);
            h.setText(text, html);
            s.send(msg);
        } catch (Exception e) {
            log.error("Failed to send email to {}: {}", to, e.getMessage());
            throw new IllegalStateException("We couldn't send the email right now. Please try again in a minute.");
        }
    }
}
