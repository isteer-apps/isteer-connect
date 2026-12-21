package com.isteer.connect.pulse;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.domain.Enums;
import com.isteer.connect.domain.User;
import com.isteer.connect.pulse.PulseDto.*;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.security.JwtService;
import com.isteer.connect.security.LoginThrottle;
import com.isteer.connect.service.AuthService;
import com.isteer.connect.service.OtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.stream.Collectors;

/**
 * Passwordless sign-in for iSteer Pulse: email -> 6-digit code -> signed in.
 * First-time users only add their name. Same accounts as iSteer Connect.
 * The admin app passes app=admin and is refused unless the account is a Pulse admin.
 */
@RestController
@RequestMapping("/api/auth/pulse")
@RequiredArgsConstructor
public class PulseAuthController {
    private final AuthService auth;
    private final OtpService otp;
    private final UserRepo users;
    private final JwtService jwt;
    private final LoginThrottle throttle;
    private final PulseStore store;
    private final PulseClock clock;
    private final com.isteer.connect.config.AppProperties props;

    @PostMapping("/start")
    public ResponseEntity<Void> start(@Valid @RequestBody StartReq r, HttpServletRequest http) {
        throttle.check("pulse-otp-ip:" + http.getRemoteAddr(), 20, 3600);
        String email = auth.normalizeEmail(r.email());
        users.findByEmailIgnoreCase(email).ifPresent(u -> {
            if (u.getStatus() == Enums.UserStatus.DEACTIVATED) throw ApiException.forbidden("This account has been deactivated. Contact HR or IT.");
        });
        otp.send(email, Enums.OtpPurpose.LOGIN);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verify")
    public AuthRes verify(@Valid @RequestBody VerifyReq r, HttpServletRequest http) {
        String email = auth.normalizeEmail(r.email());
        throttle.check("pulse-verify:" + email, 12, 900);
        otp.verify(email, Enums.OtpPurpose.LOGIN, r.code());
        var existing = users.findByEmailIgnoreCase(email);
        if (existing.isEmpty()) {
            if ("admin".equals(r.app()) && !bootstrapAdmin(email))
                throw ApiException.forbidden("This account doesn't have admin access to iSteer Pulse.");
            return new AuthRes(null, null, null, false, true, jwt.signupToken(email), suggestedName(email));
        }
        return signIn(existing.get(), r.app(), http);
    }

    @PostMapping("/complete")
    public AuthRes complete(@Valid @RequestBody CompleteReq r, HttpServletRequest http) {
        String email;
        try { email = jwt.parseSignup(r.signupToken()); }
        catch (Exception e) { throw ApiException.badRequest("Your code expired. Please start again."); }
        User u = auth.createFromVerifiedEmail(email, r.fullName());
        return signIn(u, r.app(), http);
    }

    private AuthRes signIn(User u, String app, HttpServletRequest http) {
        if (u.getStatus() == Enums.UserStatus.DEACTIVATED) throw ApiException.forbidden("This account has been deactivated. Contact HR or IT.");
        if (bootstrapAdmin(u.getEmail())) store.setAdmin(u.getId(), true);
        var row = store.user(u.getId()).orElseThrow();
        boolean admin = row.pulseAdmin();
        if ("admin".equals(app)) {
            if (!admin) throw ApiException.forbidden("This account doesn't have admin access to iSteer Pulse.");
        } else {
            if (u.getStatus() != Enums.UserStatus.ACTIVE) throw ApiException.forbidden("Daily reporting is only for current iSteer employees.");
            store.activate(u.getId(), clock.today());
            row = store.user(u.getId()).orElseThrow();
        }
        var tokens = auth.issueTokens(u, http.getHeader("User-Agent"));
        return new AuthRes(tokens.accessToken(), tokens.refreshToken(), row.person(), admin, false, null, null);
    }

    private boolean bootstrapAdmin(String email) {
        return props.adminEmails().stream().anyMatch(a -> a.equalsIgnoreCase(email));
    }

    static String suggestedName(String email) {
        String local = email.substring(0, email.indexOf('@'));
        return Arrays.stream(local.split("[._-]+")).filter(s -> !s.isBlank())
                .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1)).collect(Collectors.joining(" "));
    }
}
