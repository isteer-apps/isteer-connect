package com.isteer.connect.repo;

import com.isteer.connect.domain.EmailOtp;
import com.isteer.connect.domain.Enums;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;

public interface EmailOtpRepo extends JpaRepository<EmailOtp, Long> {
    Optional<EmailOtp> findFirstByEmailAndPurposeOrderByCreatedAtDesc(String email, Enums.OtpPurpose purpose);
    long countByEmailAndCreatedAtAfter(String email, Instant after);

    @Modifying
    @Query("delete from EmailOtp o where o.createdAt < :before")
    int deleteOlderThan(Instant before);
}
