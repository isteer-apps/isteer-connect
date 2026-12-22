package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "communities")
@Getter @Setter
public class Community {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    private String name;
    private String description;
    private String color = "#077BB1";
    private String iconUrl;
    @Enumerated(EnumType.STRING)
    private Enums.CommunityType type = Enums.CommunityType.NORMAL;
    @Enumerated(EnumType.STRING)
    private Enums.CommunityStatus status = Enums.CommunityStatus.PENDING;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
    private Instant createdAt = Instant.now();
    private Instant approvedAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by")
    private User approvedBy;
    /** Hidden by an iSteer admin: invisible to everyone except admins. */
    private boolean hidden;

    public boolean isGlobal() { return type == Enums.CommunityType.GLOBAL; }
}
