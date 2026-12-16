package com.isteer.connect.repo;

import com.isteer.connect.domain.Notification;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface NotificationRepo extends JpaRepository<Notification, Long> {
    @Query("select n from Notification n left join fetch n.actor where n.userId = :uid order by n.id desc")
    List<Notification> recent(Long uid, Pageable page);

    long countByUserIdAndReadAtIsNull(Long uid);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.userId = :uid and n.readAt is null")
    int markAllRead(Long uid, Instant now);
}
