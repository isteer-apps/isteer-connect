package com.isteer.connect.repo;

import com.isteer.connect.domain.Post;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface PostRepo extends JpaRepository<Post, Long> {

    @Query("""
        select p from Post p where p.community.id = :cid and p.deletedAt is null and p.published = true
          and p.id < :before
        order by p.pinned desc, p.id desc""")
    List<Post> forCommunity(Long cid, Long before, Pageable page);

    @Query("""
        select p from Post p join fetch p.community c where c.id in :cids and p.deletedAt is null and p.published = true
          and p.id < :before
        order by p.id desc""")
    List<Post> feed(Collection<Long> cids, Long before, Pageable page);

    @Query("select p from Post p where p.published = false and p.deletedAt is null and p.publishAt <= :now")
    List<Post> due(Instant now);

    @Query("select p from Post p join fetch p.community where p.published = false and p.deletedAt is null order by p.publishAt")
    List<Post> scheduled();

    @Query("""
        select p from Post p join fetch p.community c where c.type = com.isteer.connect.domain.Enums.CommunityType.GLOBAL
          and p.deletedAt is null and p.published = true and p.publishedAt > :since order by p.publishedAt desc""")
    List<Post> latestGlobal(Instant since, Pageable page);

    @Query("""
        select p from Post p join fetch p.community c where c.id in :cids and p.deletedAt is null and p.published = true
          and p.eventAt > :now order by p.eventAt""")
    List<Post> upcomingEvents(Collection<Long> cids, Instant now, Pageable page);

    long countByAuthorIdAndDeletedAtIsNull(Long authorId);
    long countByCreatedAtAfterAndDeletedAtIsNull(Instant after);
    long countByPublishedFalseAndDeletedAtIsNull();

    @Query("select p.community.id, count(p) from Post p, com.isteer.connect.domain.CommunityMember m where m.community.id = p.community.id and m.user.id = :uid and p.deletedAt is null and p.published = true and (m.lastSeenPostsAt is null or p.publishedAt > m.lastSeenPostsAt) and (p.author is null or p.author.id <> :uid) group by p.community.id")
    List<Object[]> newPostCounts(Long uid);
}
