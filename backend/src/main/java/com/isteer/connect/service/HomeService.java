package com.isteer.connect.service;

import com.isteer.connect.domain.*;
import com.isteer.connect.domain.Enums.*;
import com.isteer.connect.repo.*;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class HomeService {
    private final PostRepo posts;
    private final UserRepo users;
    private final MemberRepo members;
    private final CommunityService communities;
    private final PostAssembler assembler;
    private final Views views;
    private final Tenure tenure;

    @Transactional(readOnly = true)
    public Dto.Highlights highlights(Long me) {
        var latest = posts.latestGlobal(Instant.now().minus(Duration.ofDays(7)), PageRequest.of(0, 1));
        List<Dto.CommunitySummary> all = communities.list(me, false);
        List<Dto.CommunitySummary> mine = all.stream().filter(c -> c.type() != CommunityType.GLOBAL && c.myStatus() == MemberStatus.APPROVED).toList();
        List<Dto.CommunitySummary> suggested = all.stream().filter(c -> c.type() == CommunityType.NORMAL && c.myStatus() == null && c.status() == CommunityStatus.ACTIVE)
                .sorted(Comparator.comparingLong(Dto.CommunitySummary::memberCount).reversed()).limit(3).toList();
        Set<Long> cids = new HashSet<>();
        mine.forEach(c -> cids.add(c.id()));
        List<Dto.PostDto> events = cids.isEmpty() ? List.of() : assembler.many(posts.upcomingEvents(cids, Instant.now(), PageRequest.of(0, 5)), me);
        return new Dto.Highlights(latest.isEmpty() ? null : assembler.one(latest.get(0), me), mine, celebrations(), events, suggested);
    }

    @Transactional(readOnly = true)
    public List<Dto.Celebration> celebrations() {
        LocalDate today = tenure.today();
        List<Dto.Celebration> out = new ArrayList<>();
        List<User> active = users.findByStatus(UserStatus.ACTIVE);
        Set<Long> ws = views.activeStoryAuthors(active.stream().map(User::getId).toList());
        for (User u : active) {
            if (u.getBirthday() != null && sameDay(u.getBirthday(), today)) out.add(new Dto.Celebration(views.user(u, ws), "BIRTHDAY", 0));
            if (u.getJoinedOn() != null && sameDay(u.getJoinedOn(), today) && u.getJoinedOn().getYear() < today.getYear())
                out.add(new Dto.Celebration(views.user(u, ws), "ANNIVERSARY", tenure.years(u.getJoinedOn())));
        }
        return out;
    }

    static boolean sameDay(LocalDate d, LocalDate today) {
        if (d.getMonthValue() == 2 && d.getDayOfMonth() == 29 && !today.isLeapYear()) return today.getMonthValue() == 2 && today.getDayOfMonth() == 28;
        return d.getMonthValue() == today.getMonthValue() && d.getDayOfMonth() == today.getDayOfMonth();
    }
}
