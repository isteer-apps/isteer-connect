package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "direct_messages")
@Getter @Setter
public class DirectMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_id")
    private User sender;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_id")
    private User recipient;
    @Column(name = "story_id")
    private Long storyId;
    private String body;
    private Instant createdAt = Instant.now();
    private Instant readAt;
    private Instant deliveredAt;

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "dm_media", joinColumns = @JoinColumn(name = "dm_id"))
    @OrderColumn(name = "sort_order")
    private List<MediaItem> media = new ArrayList<>();
}
