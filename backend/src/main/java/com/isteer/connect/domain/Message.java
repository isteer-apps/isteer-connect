package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "messages")
@Getter @Setter
public class Message {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "community_id")
    private Long communityId;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    private User author;
    @Column(name = "thread_post_id")
    private Long threadPostId;
    private String body;
    private Instant createdAt = Instant.now();
    private Instant deletedAt;

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "message_media", joinColumns = @JoinColumn(name = "message_id"))
    @OrderColumn(name = "sort_order")
    private List<MediaItem> media = new ArrayList<>();
}
