package com.isteer.connect.pulse;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.config.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

/**
 * Lets an outside scheduler (GitHub Actions) wake the server and run due jobs.
 * Protected by a token derived from JWT_SECRET, so no extra secret has to be configured on the server.
 */
@RestController
@RequestMapping("/api/internal")
@RequiredArgsConstructor
public class InternalJobsController {
    private final PulseJobs jobs;
    private final AppProperties props;

    @PostMapping("/tick")
    public Map<String, Object> tick(@RequestHeader(value = "X-Job-Token", required = false) String token) {
        if (token == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), expected().getBytes(StandardCharsets.UTF_8)))
            throw ApiException.unauthorized("Not allowed.");
        return jobs.tick();
    }

    String expected() {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(props.jwt().secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal("isteer-internal-jobs".getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
