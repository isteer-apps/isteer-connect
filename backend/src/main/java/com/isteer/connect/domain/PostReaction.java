package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "post_reactions")
@Getter @Setter
public class PostReaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "post_id")
    private Long postId;
    @Column(name = "user_id")
    private Long userId;
    @Enumerated(EnumType.STRING)
    private Enums.ReactionType type;
    private Instant createdAt = Instant.now();
}
