package com.isteer.connect.repo;

import com.isteer.connect.domain.PostReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReactionRepo extends JpaRepository<PostReaction, Long> {
    Optional<PostReaction> findByPostIdAndUserId(Long postId, Long userId);

    @Query("select r.postId, r.type, count(r) from PostReaction r where r.postId in :ids group by r.postId, r.type")
    List<Object[]> counts(Collection<Long> ids);

    List<PostReaction> findByPostIdInAndUserId(Collection<Long> ids, Long userId);
}
