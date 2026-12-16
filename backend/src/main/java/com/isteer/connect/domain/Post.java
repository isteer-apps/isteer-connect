package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "posts")
@Getter @Setter
public class Post {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id")
    private Community community;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    private User author;
    @Enumerated(EnumType.STRING)
    private Enums.PostKind kind = Enums.PostKind.TEXT;
    private String title;
    private String body;
    private Instant eventAt;
    private String eventPlace;
    private boolean pinned;
    private Instant publishAt;
    private boolean published = true;
    private Instant publishedAt;
    private Instant createdAt = Instant.now();
    private Instant deletedAt;

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "post_media", joinColumns = @JoinColumn(name = "post_id"))
    @OrderColumn(name = "sort_order")
    private List<MediaItem> media = new ArrayList<>();
}
