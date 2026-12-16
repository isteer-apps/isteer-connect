package com.isteer.connect.repo;

import com.isteer.connect.domain.EventRsvp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RsvpRepo extends JpaRepository<EventRsvp, Long> {
    Optional<EventRsvp> findByPostIdAndUserId(Long postId, Long userId);

    @Query("select r.postId, r.going, count(r) from EventRsvp r where r.postId in :ids group by r.postId, r.going")
    List<Object[]> counts(Collection<Long> ids);

    List<EventRsvp> findByPostIdInAndUserId(Collection<Long> ids, Long userId);
}
