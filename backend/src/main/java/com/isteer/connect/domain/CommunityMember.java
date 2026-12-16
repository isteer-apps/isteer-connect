package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "community_members")
@Getter @Setter
public class CommunityMember {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id")
    private Community community;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;
    @Enumerated(EnumType.STRING)
    private Enums.MemberRole role = Enums.MemberRole.MEMBER;
    @Enumerated(EnumType.STRING)
    private Enums.MemberStatus status = Enums.MemberStatus.PENDING;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "added_by")
    private User addedBy;
    private Instant requestedAt = Instant.now();
    private Instant approvedAt;
    private boolean muted;
    private Instant lastReadMessagesAt;
    private Instant lastSeenPostsAt;

    public boolean isApproved() { return status == Enums.MemberStatus.APPROVED; }
}
