package com.isteer.connect.repo;

import com.isteer.connect.domain.Community;
import com.isteer.connect.domain.Enums;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityRepo extends JpaRepository<Community, Long> {
    Optional<Community> findBySlug(String slug);
    boolean existsBySlug(String slug);
    boolean existsByNameIgnoreCaseAndStatusNot(String name, Enums.CommunityStatus status);
    Optional<Community> findFirstByType(Enums.CommunityType type);
    List<Community> findByStatusOrderByName(Enums.CommunityStatus status);
    List<Community> findByStatusOrderByCreatedAtAsc(Enums.CommunityStatus status);
    List<Community> findByCreatedByIdAndStatus(Long userId, Enums.CommunityStatus status);
    long countByStatus(Enums.CommunityStatus status);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "delete from communities where id = :id", nativeQuery = true)
    int deleteHard(Long id);
}
