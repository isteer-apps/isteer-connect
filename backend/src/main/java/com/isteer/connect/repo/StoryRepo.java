package com.isteer.connect.repo;

import com.isteer.connect.domain.Story;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface StoryRepo extends JpaRepository<Story, Long> {
    @Query("select s from Story s join fetch s.author left join fetch s.community where s.deletedAt is null and s.expiresAt > :now order by s.createdAt")
    List<Story> active(Instant now);

    @Query("select s from Story s join fetch s.author left join fetch s.community where s.deletedAt is null and s.expiresAt > :now and s.author.id = :uid order by s.createdAt")
    List<Story> activeByAuthor(Long uid, Instant now);

    @Query("select s from Story s join fetch s.author left join fetch s.community where s.deletedAt is null and s.expiresAt > :now and s.community.id = :cid order by s.createdAt")
    List<Story> activeByCommunity(Long cid, Instant now);

    @Query("select s from Story s join fetch s.author left join fetch s.community where s.deletedAt is null and s.expiresAt <= :now and s.author.id = :uid order by s.createdAt desc")
    List<Story> achievements(Long uid, Instant now);

    long countByAuthorIdAndDeletedAtIsNullAndExpiresAtBefore(Long uid, Instant now);

    @Query("select distinct s.author.id from Story s where s.deletedAt is null and s.expiresAt > :now and s.author.id in :ids")
    List<Long> authorsWithActive(Collection<Long> ids, Instant now);

    @org.springframework.data.jpa.repository.Modifying
    @Query(value = "delete from stories where community_id = :cid", nativeQuery = true)
    int deleteByCommunity(Long cid);
}
