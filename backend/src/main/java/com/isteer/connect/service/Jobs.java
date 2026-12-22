package com.isteer.connect.service;

import com.isteer.connect.domain.Enums.PostKind;
import com.isteer.connect.domain.Post;
import com.isteer.connect.repo.EmailOtpRepo;
import com.isteer.connect.repo.PostRepo;
import com.isteer.connect.repo.RefreshTokenRepo;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Slf4j
@Component
@RequiredArgsConstructor
public class Jobs {
    private final PostService postService;
    private final HomeService home;
    private final CommunityService communities;
    private final PostRepo posts;
    private final EmailOtpRepo otps;
    private final RefreshTokenRepo refreshTokens;
    private final JdbcTemplate jdbc;
    private final Tenure tenure;

    /** Publishes scheduled announcements (e.g. New Year at midnight). */
    @Scheduled(fixedDelay = 30_000, initialDelay = 15_000)
    public void publishScheduled() {
        int n = postService.publishDue();
        if (n > 0) log.info("Published {} scheduled post(s)", n);
    }

    /** Birthday and work-anniversary wishes in iSteer Global, once per person per day. */
    @Scheduled(cron = "${app.celebrations.cron}", zone = "${app.timezone}")
    @Transactional
    public void celebrations() {
        var today = tenure.today();
        for (var c : home.celebrations()) {
            int inserted = jdbc.update("insert into celebration_log(user_id, kind, on_date) values (?,?,?) on conflict do nothing",
                    c.user().id(), c.kind(), today);
            if (inserted == 0) continue;
            String first = c.user().fullName().split(" ")[0];
            Post p = new Post();
            p.setCommunity(communities.global());
            p.setKind(PostKind.CELEBRATION);
            if ("BIRTHDAY".equals(c.kind())) {
                p.setTitle("Happy birthday, " + first + "! 🎂");
                p.setBody("Wishing @" + c.user().username() + " a wonderful year ahead from everyone at iSteer.");
            } else {
                int y = c.years();
                String stone = y < 5 ? "" : y == 5 ? " A silver stone, well earned." : y == 6 ? " That's a gold stone now!" : "";
                p.setTitle("Happy " + ordinal(y) + " work anniversary, " + first + "! 🎉");
                p.setBody(y + (y == 1 ? " year" : " years") + " with iSteer today. Thank you, @" + c.user().username() + "!" + stone);
            }
            p.setPublished(true);
            p.setPublishedAt(Instant.now());
            posts.save(p);
            postService.announce(p);
        }
    }

    @Scheduled(cron = "0 15 3 * * *")
    @Transactional
    public void cleanup() {
        otps.deleteOlderThan(Instant.now().minus(Duration.ofDays(2)));
        refreshTokens.purge(Instant.now());
        jdbc.update("delete from notifications where read_at is not null and read_at < now() - interval '2 days'");
    }

    static String ordinal(int n) {
        int m = n % 100;
        String suf = (m >= 11 && m <= 13) ? "th" : switch (n % 10) { case 1 -> "st"; case 2 -> "nd"; case 3 -> "rd"; default -> "th"; };
        return n + suf;
    }
}
