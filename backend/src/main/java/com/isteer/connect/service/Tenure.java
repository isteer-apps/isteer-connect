package com.isteer.connect.service;

import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.Enums.StoneTier;
import com.isteer.connect.web.dto.Dto;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;

/**
 * Tenure stones: Bronze for 1-4 full years, Silver at exactly 5, Gold above 5.
 * The number on the stone is the full years completed. Founders get a diamond (shown on the profile only).
 */
@Component
public class Tenure {
    private final ZoneId zone;

    public Tenure(AppProperties props) { this.zone = ZoneId.of(props.timezone()); }

    public LocalDate today() { return LocalDate.now(zone); }
    public ZoneId zone() { return zone; }

    public int years(LocalDate joinedOn) {
        if (joinedOn == null || joinedOn.isAfter(today())) return 0;
        return Period.between(joinedOn, today()).getYears();
    }

    public Dto.Stone stone(LocalDate joinedOn) {
        int y = years(joinedOn);
        if (y < 1) return null;
        StoneTier t = y < 5 ? StoneTier.BRONZE : y == 5 ? StoneTier.SILVER : StoneTier.GOLD;
        return new Dto.Stone(t, y);
    }
}
