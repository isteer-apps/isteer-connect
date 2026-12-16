package com.isteer.connect.repo;

import com.isteer.connect.domain.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;

public interface RefreshTokenRepo extends JpaRepository<RefreshToken, Long> {
    Optional<RefreshToken> findByTokenHash(String hash);

    @Modifying
    @Query("update RefreshToken t set t.revokedAt = :now where t.user.id = :userId and t.revokedAt is null")
    int revokeAll(Long userId, Instant now);

    @Modifying
    @Query("delete from RefreshToken t where t.expiresAt < :now or t.revokedAt < :now")
    int purge(Instant now);
}
