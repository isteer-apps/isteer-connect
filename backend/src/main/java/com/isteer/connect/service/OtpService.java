package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.EmailOtp;
import com.isteer.connect.domain.Enums.OtpPurpose;
import com.isteer.connect.repo.EmailOtpRepo;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class OtpService {
    private static final SecureRandom RNG = new SecureRandom();
    private final EmailOtpRepo repo;
    private final PasswordEncoder encoder;
    private final MailService mail;
    private final AppProperties props;

    @Transactional
    public void send(String email, OtpPurpose purpose) {
        var cfg = props.otp();
        repo.findFirstByEmailAndPurposeOrderByCreatedAtDesc(email, purpose).ifPresent(last -> {
            long secs = Duration.between(last.getCreatedAt(), Instant.now()).getSeconds();
            if (secs < cfg.resendSeconds())
                throw ApiException.tooMany("Please wait " + (cfg.resendSeconds() - secs) + " seconds before asking for a new code.");
        });
        if (repo.countByEmailAndCreatedAtAfter(email, Instant.now().minus(Duration.ofHours(1))) >= cfg.maxPerHour())
            throw ApiException.tooMany("Too many codes requested. Please try again in an hour.");

        String code = String.format("%06d", RNG.nextInt(1_000_000));
        EmailOtp otp = new EmailOtp();
        otp.setEmail(email);
        otp.setPurpose(purpose);
        otp.setCodeHash(encoder.encode(code));
        otp.setExpiresAt(Instant.now().plus(Duration.ofMinutes(cfg.minutesValid())));
        repo.save(otp);

        if (cfg.logToConsole() || !mail.configured()) log.warn("[DEV ONLY] {} code for {}: {}", purpose, email, code);
        mail.sendOtp(email, code, purpose == OtpPurpose.RESET);
    }

    /** Checks and consumes the latest code. */
    @Transactional(noRollbackFor = ApiException.class)
    public void verify(String email, OtpPurpose purpose, String code) {
        EmailOtp otp = repo.findFirstByEmailAndPurposeOrderByCreatedAtDesc(email, purpose)
                .orElseThrow(() -> ApiException.badRequest("Ask for a new code first."));
        if (otp.getConsumedAt() != null || otp.getExpiresAt().isBefore(Instant.now()))
            throw ApiException.badRequest("This code has expired. Ask for a new one.");
        if (otp.getAttempts() >= props.otp().maxAttempts())
            throw ApiException.badRequest("Too many wrong attempts. Ask for a new code.");
        otp.setAttempts(otp.getAttempts() + 1);
        if (!encoder.matches(code, otp.getCodeHash())) {
            repo.save(otp);
            throw ApiException.badRequest("That code isn't right. Check your email and try again.");
        }
        otp.setConsumedAt(Instant.now());
        repo.save(otp);
    }
}
