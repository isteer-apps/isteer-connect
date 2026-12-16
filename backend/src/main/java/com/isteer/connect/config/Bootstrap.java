package com.isteer.connect.config;

import com.isteer.connect.common.Slugs;
import com.isteer.connect.domain.Community;
import com.isteer.connect.domain.Enums;
import com.isteer.connect.repo.CommunityRepo;
import com.isteer.connect.repo.UserRepo;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/** Creates iSteer Global, iSteer Alumni and the starter communities on first run, and applies BOOTSTRAP_ADMIN_EMAILS. */
@Slf4j
@Component
@RequiredArgsConstructor
public class Bootstrap implements ApplicationRunner {
    private static final String[] COLORS = {"#A3245F", "#C25A14", "#157A43", "#5A2FB0", "#0B7285", "#125C7E"};
    private final CommunityRepo communities;
    private final UserRepo users;
    private final AppProperties props;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        ensure("global", "iSteer Global", "Announcements and greetings for everyone at iSteer.", "#077BB1", Enums.CommunityType.GLOBAL);
        ensure("isteer-alumni", "iSteer Alumni", "Stay in touch after you move on from iSteer.", "#5A6478", Enums.CommunityType.ALUMNI);
        int i = 0;
        for (String name : props.seedCommunityNames()) {
            ensure(Slugs.of(name), name, null, COLORS[i++ % COLORS.length], Enums.CommunityType.NORMAL);
        }
        for (String email : props.adminEmails()) {
            users.findByEmailIgnoreCase(email).filter(u -> u.getRole() != Enums.Role.ADMIN).ifPresent(u -> {
                u.setRole(Enums.Role.ADMIN);
                log.info("Granted admin to {}", email);
            });
        }
    }

    private void ensure(String slug, String name, String description, String color, Enums.CommunityType type) {
        if (communities.existsBySlug(slug)) return;
        if (type != Enums.CommunityType.NORMAL && communities.findFirstByType(type).isPresent()) return;
        Community c = new Community();
        c.setSlug(slug); c.setName(name); c.setDescription(description); c.setColor(color); c.setType(type);
        c.setStatus(Enums.CommunityStatus.ACTIVE); c.setApprovedAt(Instant.now());
        communities.save(c);
        log.info("Created community {}", name);
    }
}
