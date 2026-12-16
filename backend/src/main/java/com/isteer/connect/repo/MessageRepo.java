package com.isteer.connect.repo;

import com.isteer.connect.domain.Message;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface MessageRepo extends JpaRepository<Message, Long> {
    @Query("""
        select m from Message m left join fetch m.author where m.communityId = :cid and m.threadPostId is null and m.deletedAt is null
          and m.id < :before order by m.id desc""")
    List<Message> chat(Long cid, Long before, Pageable page);

    @Query("select m from Message m left join fetch m.author where m.threadPostId = :postId and m.deletedAt is null order by m.id")
    List<Message> thread(Long postId);

    @Query("select m.threadPostId, count(m), max(m.createdAt) from Message m where m.threadPostId in :ids and m.deletedAt is null group by m.threadPostId")
    List<Object[]> replyStats(Collection<Long> ids);

    @Query("""
        select m.threadPostId, max(m.createdAt) from Message m where m.communityId = :cid and m.threadPostId is not null and m.deletedAt is null
        group by m.threadPostId order by max(m.createdAt) desc""")
    List<Object[]> activeThreads(Long cid, Pageable page);

    @Query("select count(m) from Message m where m.communityId = :cid and m.threadPostId is null and m.deletedAt is null and m.createdAt > :since and (m.author is null or m.author.id <> :uid)")
    long unread(Long cid, Instant since, Long uid);

    @Query("select distinct m.author.id from Message m where m.threadPostId = :postId and m.author is not null")
    List<Long> threadParticipants(Long postId);
}
