package com.isteer.connect.repo;

import com.isteer.connect.domain.StoryView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface StoryViewRepo extends JpaRepository<StoryView, Long> {
    boolean existsByStoryIdAndViewerId(Long storyId, Long viewerId);

    @Query("select v.storyId from StoryView v where v.viewer.id = :uid and v.storyId in :ids")
    List<Long> seen(Long uid, Collection<Long> ids);

    @Query("select v.storyId from StoryView v where v.viewer.id = :uid and v.liked = true and v.storyId in :ids")
    List<Long> liked(Long uid, Collection<Long> ids);

    java.util.Optional<StoryView> findByStoryIdAndViewerId(Long storyId, Long viewerId);

    @Query("select v.storyId, count(v) from StoryView v where v.storyId in :ids group by v.storyId")
    List<Object[]> counts(Collection<Long> ids);

    @Query("select v from StoryView v join fetch v.viewer where v.storyId = :sid order by v.viewedAt desc")
    List<StoryView> viewers(Long sid);
}
