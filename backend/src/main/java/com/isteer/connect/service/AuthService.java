package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.Enums;
import com.isteer.connect.domain.RefreshToken;
import com.isteer.connect.domain.User;
import com.isteer.connect.repo.RefreshTokenRepo;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.security.JwtService;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepo users;
    private final RefreshTokenRepo refreshTokens;
    private final OtpService otp;
    private final JwtService jwt;
    private final PasswordEncoder encoder;
    private final AppProperties props;
    private final Views views;
    private final CommunityService communities;

    public String normalizeEmail(String email) {
        String e = email.trim().toLowerCase(Locale.ROOT);
        String domain = props.allowedEmailDomain().toLowerCase(Locale.ROOT);
        if (!e.endsWith("@" + domain)) throw ApiException.badRequest("Only @" + domain + " email addresses can join.");
        return e;
    }

    public void startSignup(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("An account with this email already exists. Sign in instead.");
        otp.send(email, Enums.OtpPurpose.SIGNUP);
    }

    public Dto.VerifyRes verifySignup(String rawEmail, String code) {
        String email = normalizeEmail(rawEmail);
        otp.verify(email, Enums.OtpPurpose.SIGNUP, code);
        String local = email.substring(0, email.indexOf('@'));
        String suggestedUser = local.replaceAll("[^a-z0-9._]", "");
        if (suggestedUser.length() > 30) suggestedUser = suggestedUser.substring(0, 30);
        if (users.existsByUsernameIgnoreCase(suggestedUser)) suggestedUser = "";
        String name = String.join(" ", java.util.Arrays.stream(local.split("[._-]+")).filter(s -> !s.isBlank())
                .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1)).toList());
        return new Dto.VerifyRes(jwt.signupToken(email), suggestedUser, name);
    }

    @Transactional
    public Dto.AuthRes completeSignup(Dto.CompleteSignupReq req, String userAgent) {
        String email;
        try { email = jwt.parseSignup(req.signupToken()); }
        catch (Exception e) { throw ApiException.badRequest("Your verification expired. Please start again."); }
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("An account with this email already exists.");
        String username = req.username().trim().toLowerCase(Locale.ROOT);
        if (users.existsByUsernameIgnoreCase(username)) throw ApiException.conflict("That username is taken. Try another.");
        checkPassword(req.password());

        User u = new User();
        u.setEmail(email);
        u.setUsername(username);
        u.setFullName(req.fullName().trim());
        u.setDesignation(blankToNull(req.designation()));
        u.setPasswordHash(encoder.encode(req.password()));
        if (props.adminEmails().stream().anyMatch(a -> a.equalsIgnoreCase(email))) u.setRole(Enums.Role.ADMIN);
        users.save(u);
        communities.onUserCreated(u);
        return issue(u, userAgent);
    }

    @Transactional
    public Dto.AuthRes login(Dto.LoginReq req, String userAgent) {
        String login = req.login().trim().toLowerCase(Locale.ROOT);
        User u = (login.contains("@") ? users.findByEmailIgnoreCase(login) : users.findByUsernameIgnoreCase(login))
                .orElseThrow(() -> ApiException.unauthorized("Wrong email/username or password."));
        if (!encoder.matches(req.password(), u.getPasswordHash())) throw ApiException.unauthorized("Wrong email/username or password.");
        if (u.getStatus() == Enums.UserStatus.DEACTIVATED) throw ApiException.forbidden("This account has been deactivated. Contact HR or IT.");
        return issue(u, userAgent);
    }

    @Transactional
    public Dto.AuthRes refresh(String token, String userAgent) {
        RefreshToken rt = refreshTokens.findByTokenHash(JwtService.sha256(token))
                .orElseThrow(() -> ApiException.unauthorized("Please sign in again."));
        if (rt.getRevokedAt() != null || rt.getExpiresAt().isBefore(Instant.now())) throw ApiException.unauthorized("Please sign in again.");
        User u = rt.getUser();
        if (u.getStatus() == Enums.UserStatus.DEACTIVATED) throw ApiException.unauthorized("This account has been deactivated.");
        rt.setRevokedAt(Instant.now()); // rotate
        u.setLastSeenAt(Instant.now());
        return issue(u, userAgent);
    }

    @Transactional
    public void logout(String token) {
        if (token == null) return;
        refreshTokens.findByTokenHash(JwtService.sha256(token)).ifPresent(t -> t.setRevokedAt(Instant.now()));
    }

    public void forgot(String rawEmail) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        // Don't reveal whether the account exists.
        users.findByEmailIgnoreCase(email).filter(u -> u.getStatus() != Enums.UserStatus.DEACTIVATED)
                .ifPresent(u -> otp.send(email, Enums.OtpPurpose.RESET));
    }

    @Transactional
    public void reset(Dto.ResetReq req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        User u = users.findByEmailIgnoreCase(email).orElseThrow(() -> ApiException.badRequest("That code isn't right."));
        otp.verify(email, Enums.OtpPurpose.RESET, req.code());
        checkPassword(req.newPassword());
        u.setPasswordHash(encoder.encode(req.newPassword()));
        refreshTokens.revokeAll(u.getId(), Instant.now());
    }

    @Transactional
    public void changePassword(Long userId, Dto.PasswordReq req) {
        User u = users.findById(userId).orElseThrow();
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) throw ApiException.badRequest("Your current password isn't right.");
        checkPassword(req.newPassword());
        u.setPasswordHash(encoder.encode(req.newPassword()));
    }

    /** Signs a user in (new refresh token + access token). Used by iSteer Pulse's code-based login too. */
    @Transactional
    public Dto.AuthRes issueTokens(User u, String userAgent) {
        u.setLastSeenAt(Instant.now());
        return issue(u, userAgent);
    }

    /** Creates an account for someone who proved their email with a code but has never signed up (no password yet). */
    @Transactional
    public User createFromVerifiedEmail(String email, String fullName) {
        if (users.existsByEmailIgnoreCase(email)) return users.findByEmailIgnoreCase(email).orElseThrow();
        String local = email.substring(0, email.indexOf('@')).replaceAll("[^a-z0-9._]", "");
        if (local.length() > 24) local = local.substring(0, 24);
        if (local.length() < 3) local = local + "user";
        String username = local;
        for (int i = 2; users.existsByUsernameIgnoreCase(username); i++) username = local + i;
        User u = new User();
        u.setEmail(email);
        u.setUsername(username);
        u.setFullName(fullName.trim());
        // No usable password: they sign in with an email code, or set one later with "Forgot password".
        u.setPasswordHash(encoder.encode(JwtService.randomToken()));
        if (props.adminEmails().stream().anyMatch(a -> a.equalsIgnoreCase(email))) u.setRole(Enums.Role.ADMIN);
        users.save(u);
        communities.onUserCreated(u);
        return u;
    }

    private Dto.AuthRes issue(User u, String userAgent) {
        String raw = JwtService.randomToken();
        RefreshToken rt = new RefreshToken();
        rt.setUser(u);
        rt.setTokenHash(JwtService.sha256(raw));
        rt.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(300, userAgent.length())));
        rt.setExpiresAt(Instant.now().plus(Duration.ofDays(props.jwt().refreshDays())));
        refreshTokens.save(rt);
        return new Dto.AuthRes(jwt.access(u), raw, views.me(u));
    }

    private static void checkPassword(String p) {
        if (p.length() < 8 || !p.matches(".*[A-Za-z].*") || !p.matches(".*\\d.*"))
            throw ApiException.badRequest("Use at least 8 characters with a letter and a number.");
    }

    static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
