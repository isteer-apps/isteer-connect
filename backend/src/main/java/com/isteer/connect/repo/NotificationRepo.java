package com.isteer.connect.repo;

import com.isteer.connect.domain.Notification;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface NotificationRepo extends JpaRepository<Notification, Long> {
    /** Unread ones, plus read ones from the last 24 hours (older read ones are hidden). */
    @Query("select n from Notification n left join fetch n.actor where n.userId = :uid and (n.readAt is null or n.readAt > :readSince) order by n.id desc")
    List<Notification> recent(Long uid, java.time.Instant readSince, Pageable page);

    default List<Notification> recent(Long uid, Pageable page) {
        return recent(uid, java.time.Instant.now().minus(java.time.Duration.ofHours(24)), page);
    }

    @org.springframework.data.jpa.repository.Modifying
    @Query(value = "delete from notifications where read_at is not null and read_at < :before", nativeQuery = true)
    int deleteReadBefore(java.time.Instant before);

    long countByUserIdAndReadAtIsNull(Long uid);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.userId = :uid and n.readAt is null")
    int markAllRead(Long uid, Instant now);
}
