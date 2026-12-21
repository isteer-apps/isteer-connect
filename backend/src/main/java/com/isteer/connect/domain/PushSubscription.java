package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "push_subscriptions")
@Getter @Setter
public class PushSubscription {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    private String endpoint;
    private String p256dh;
    private String auth;
    private String userAgent;
    private String app = "CONNECT";
    private Instant createdAt = Instant.now();
}
