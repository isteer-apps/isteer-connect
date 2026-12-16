package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "email_otps")
@Getter @Setter
public class EmailOtp {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    @Enumerated(EnumType.STRING)
    private Enums.OtpPurpose purpose;
    private String codeHash;
    private Instant expiresAt;
    private int attempts;
    private Instant consumedAt;
    private Instant createdAt = Instant.now();
}
