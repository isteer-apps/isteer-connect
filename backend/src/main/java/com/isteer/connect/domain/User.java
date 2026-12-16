package com.isteer.connect.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "users")
@Getter @Setter
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String username;
    private String passwordHash;
    private String fullName;
    private String designation;
    private String team;
    private String bio;
    private String avatarUrl;
    private LocalDate birthday;
    private LocalDate joinedOn;
    private boolean founder;
    @Enumerated(EnumType.STRING)
    private Enums.Role role = Enums.Role.USER;
    @Enumerated(EnumType.STRING)
    private Enums.UserStatus status = Enums.UserStatus.ACTIVE;
    private Instant createdAt = Instant.now();
    private Instant lastSeenAt;

    public boolean isAdmin() { return role == Enums.Role.ADMIN; }
}
