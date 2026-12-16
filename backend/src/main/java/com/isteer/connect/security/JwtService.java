package com.isteer.connect.security;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.HexFormat;

@Service
public class JwtService {
    private final SecretKey key;
    private final Duration accessTtl;
    private static final SecureRandom RNG = new SecureRandom();

    public JwtService(AppProperties props) {
        byte[] secret = props.jwt().secret().getBytes(StandardCharsets.UTF_8);
        if (secret.length < 64) throw new IllegalStateException("JWT_SECRET must be at least 64 characters long");
        this.key = Keys.hmacShaKeyFor(secret);
        this.accessTtl = Duration.ofMinutes(props.jwt().accessMinutes());
    }

    public String access(User u) {
        Instant now = Instant.now();
        return Jwts.builder().subject(String.valueOf(u.getId()))
                .claim("u", u.getUsername()).claim("a", u.isAdmin()).claim("t", "access")
                .issuedAt(Date.from(now)).expiration(Date.from(now.plus(accessTtl)))
                .signWith(key).compact();
    }

    /** Short-lived token proving an email was verified by OTP; used to finish sign-up. */
    public String signupToken(String email) {
        Instant now = Instant.now();
        return Jwts.builder().subject(email).claim("t", "signup")
                .issuedAt(Date.from(now)).expiration(Date.from(now.plus(Duration.ofMinutes(30))))
                .signWith(key).compact();
    }

    public AuthUser parseAccess(String token) {
        Claims c = parse(token);
        if (!"access".equals(c.get("t"))) throw new IllegalArgumentException("Wrong token type");
        return new AuthUser(Long.valueOf(c.getSubject()), (String) c.get("u"), Boolean.TRUE.equals(c.get("a")));
    }

    public String parseSignup(String token) {
        Claims c = parse(token);
        if (!"signup".equals(c.get("t"))) throw new IllegalArgumentException("Wrong token type");
        return c.getSubject();
    }

    private Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    public static String randomToken() {
        byte[] b = new byte[32];
        RNG.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    public static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
