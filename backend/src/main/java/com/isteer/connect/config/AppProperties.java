package com.isteer.connect.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String name,
        String publicUrl,
        String allowedEmailDomain,
        String bootstrapAdminEmails,
        String corsAllowedOrigins,
        String timezone,
        String seedCommunities,
        Jwt jwt,
        Otp otp,
        Mail mail,
        Storage storage,
        Media media,
        Push push,
        Stories stories,
        Celebrations celebrations,
        Pulse pulse) {

    public record Jwt(String secret, int accessMinutes, int refreshDays) {}
    public record Otp(int minutesValid, int resendSeconds, int maxPerHour, int maxAttempts, boolean logToConsole) {}
    public record Mail(String from) {}
    public record Storage(String type, String localDir, String publicBaseUrl, S3 s3) {}
    public record S3(String bucket, String region, String endpoint, String accessKey, String secretKey, boolean pathStyle) {}
    public record Media(int maxImageMb, int maxVideoMb, int maxFileMb) {}
    public record Push(String vapidPublicKey, String vapidPrivateKey, String subject) {}
    public record Stories(int hours) {}
    public record Celebrations(String cron) {}
    /** iSteer Pulse (daily APO record): where its two apps live, used in emails and push links. */
    public record Pulse(String userUrl, String adminUrl) {}

    public List<String> adminEmails() { return split(bootstrapAdminEmails); }
    public List<String> corsOrigins() { return split(corsAllowedOrigins); }
    public List<String> seedCommunityNames() { return split(seedCommunities); }

    private static List<String> split(String s) {
        if (s == null || s.isBlank()) return List.of();
        return Arrays.stream(s.split(",")).map(String::trim).filter(x -> !x.isEmpty()).toList();
    }
}
