package com.isteer.connect.genie;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.Enums;
import com.isteer.connect.repo.UserRepo;
import com.isteer.connect.security.AuthUser;
import com.isteer.connect.security.Me;
import com.isteer.connect.service.CommunityService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

/**
 * Genie turns a short request (typed or spoken) into a draft meeting or message.
 * It never sends anything itself: the app shows the draft, the person edits it,
 * and only their confirm posts it through the normal community endpoints.
 */
@RestController
@RequestMapping("/api/genie")
@RequiredArgsConstructor
public class GenieController {
    private final CommunityService communities;
    private final UserRepo users;
    private final AppProperties props;

    public record UnderstandReq(@NotBlank @Size(max = 600) String text) {}

    public record Understood(GenieParser.Result draft, List<GenieParser.Target> communities) {}

    @PostMapping("/understand")
    public Understood understand(@Valid @RequestBody UnderstandReq r) {
        AuthUser me = Me.get();
        List<GenieParser.Target> mine = communities.list(me.id(), true, false).stream()
                .filter(c -> c.type() == Enums.CommunityType.GLOBAL ? me.admin()
                        : c.status() == Enums.CommunityStatus.ACTIVE && c.myStatus() == Enums.MemberStatus.APPROVED)
                .map(c -> new GenieParser.Target(c.id(), c.name(), c.slug())).toList();
        String first = users.findById(me.id()).map(u -> u.getFullName() == null ? "" : u.getFullName().split(" ")[0]).orElse("");
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(props.timezone()));
        return new Understood(GenieParser.parse(r.text(), mine, now, first), mine);
    }
}
