package com.isteer.connect.web;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.security.LoginThrottle;
import com.isteer.connect.service.AuthService;
import com.isteer.connect.service.PushSender;
import com.isteer.connect.web.dto.Dto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class AuthController {
    private final AuthService auth;
    private final LoginThrottle throttle;
    private final AppProperties props;
    private final PushSender push;

    @GetMapping("/config")
    public Dto.PublicConfig config() {
        return new Dto.PublicConfig(props.name(), props.allowedEmailDomain(), push.enabled() ? props.push().vapidPublicKey() : null, props.media().maxVideoMb());
    }

    @PostMapping("/auth/signup/start")
    public ResponseEntity<Void> start(@Valid @RequestBody Dto.EmailReq r, HttpServletRequest req) {
        throttle.check("otp-ip:" + ip(req), 20, 3600);
        auth.startSignup(r.email());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/signup/verify")
    public Dto.VerifyRes verify(@Valid @RequestBody Dto.VerifyReq r, HttpServletRequest req) {
        throttle.check("verify-ip:" + ip(req), 30, 900);
        return auth.verifySignup(r.email(), r.code());
    }

    @PostMapping("/auth/signup/complete")
    public Dto.AuthRes complete(@Valid @RequestBody Dto.CompleteSignupReq r, HttpServletRequest req) {
        return auth.completeSignup(r, req.getHeader("User-Agent"));
    }

    @PostMapping("/auth/login")
    public Dto.AuthRes login(@Valid @RequestBody Dto.LoginReq r, HttpServletRequest req) {
        throttle.check("login-ip:" + ip(req), 30, 900);
        throttle.check("login:" + r.login().toLowerCase(), 8, 900);
        return auth.login(r, req.getHeader("User-Agent"));
    }

    @PostMapping("/auth/refresh")
    public Dto.AuthRes refresh(@Valid @RequestBody Dto.RefreshReq r, HttpServletRequest req) {
        return auth.refresh(r.refreshToken(), req.getHeader("User-Agent"));
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) Dto.RefreshReq r) {
        auth.logout(r == null ? null : r.refreshToken());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/password/forgot")
    public ResponseEntity<Void> forgot(@Valid @RequestBody Dto.EmailReq r, HttpServletRequest req) {
        throttle.check("otp-ip:" + ip(req), 20, 3600);
        auth.forgot(r.email());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/password/reset")
    public ResponseEntity<Void> reset(@Valid @RequestBody Dto.ResetReq r, HttpServletRequest req) {
        throttle.check("verify-ip:" + ip(req), 30, 900);
        auth.reset(r);
        return ResponseEntity.noContent().build();
    }

    static String ip(HttpServletRequest r) { return r.getRemoteAddr(); }
}
