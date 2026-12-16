package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "stories")
@Getter @Setter
public class Story {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id")
    private User author;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "community_id")
    private Community community;
    private String mediaUrl;
    @Enumerated(EnumType.STRING)
    private Enums.MediaType mediaType;
    private String text;
    private String bgColor;
    private Instant createdAt = Instant.now();
    private Instant expiresAt;
    private Instant deletedAt;
}
