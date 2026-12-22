package com.isteer.connect.repo;

import com.isteer.connect.domain.DirectMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface DirectMessageRepo extends JpaRepository<DirectMessage, Long> {
    @Query("""
        select d from DirectMessage d join fetch d.sender join fetch d.recipient
        where (d.sender.id = :a and d.recipient.id = :b) or (d.sender.id = :b and d.recipient.id = :a) order by d.id desc""")
    List<DirectMessage> between(Long a, Long b, Pageable page);

    @Query("select d from DirectMessage d join fetch d.sender join fetch d.recipient where d.sender.id = :uid or d.recipient.id = :uid order by d.id desc")
    List<DirectMessage> involving(Long uid, Pageable page);

    long countByRecipientIdAndReadAtIsNull(Long uid);

    @Modifying
    @Query("update DirectMessage d set d.deliveredAt = :now where d.recipient.id = :me and d.sender.id = :other and d.deliveredAt is null")
    int markDeliveredFrom(Long me, Long other, Instant now);

    @Query("select distinct d.sender.id from DirectMessage d where d.recipient.id = :me and d.deliveredAt is null")
    List<Long> undeliveredSenders(Long me);

    @Modifying
    @Query("update DirectMessage d set d.deliveredAt = :now where d.recipient.id = :me and d.deliveredAt is null")
    int markAllDelivered(Long me, Instant now);

    @Modifying
    @Query("update DirectMessage d set d.readAt = :now where d.recipient.id = :me and d.sender.id = :other and d.readAt is null")
    int markRead(Long me, Long other, Instant now);
}
