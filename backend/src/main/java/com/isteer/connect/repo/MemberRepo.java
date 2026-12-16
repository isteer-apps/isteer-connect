package com.isteer.connect.repo;

import com.isteer.connect.domain.CommunityMember;
import com.isteer.connect.domain.Enums;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface MemberRepo extends JpaRepository<CommunityMember, Long> {
    Optional<CommunityMember> findByCommunityIdAndUserId(Long communityId, Long userId);
    List<CommunityMember> findByUserId(Long userId);
    List<CommunityMember> findByCommunityIdAndStatus(Long communityId, Enums.MemberStatus status);
    long countByCommunityIdAndStatus(Long communityId, Enums.MemberStatus status);
    long countByStatus(Enums.MemberStatus status);

    @Query("select m from CommunityMember m join fetch m.user u where m.community.id = :cid and m.status = com.isteer.connect.domain.Enums.MemberStatus.APPROVED order by case m.role when com.isteer.connect.domain.Enums.MemberRole.OWNER then 0 when com.isteer.connect.domain.Enums.MemberRole.MODERATOR then 1 else 2 end, u.fullName")
    List<CommunityMember> approvedWithUsers(Long cid);

    @Query("select m from CommunityMember m join fetch m.user where m.community.id = :cid and m.status = com.isteer.connect.domain.Enums.MemberStatus.APPROVED order by m.approvedAt desc")
    List<CommunityMember> recent(Long cid, Pageable page);

    @Query("select m.community.id, count(m) from CommunityMember m where m.status = com.isteer.connect.domain.Enums.MemberStatus.APPROVED group by m.community.id")
    List<Object[]> approvedCounts();

    @Query("select m from CommunityMember m join fetch m.user join fetch m.community c where m.status = com.isteer.connect.domain.Enums.MemberStatus.PENDING and c.status = com.isteer.connect.domain.Enums.CommunityStatus.ACTIVE order by m.requestedAt")
    List<CommunityMember> pendingRequests();

    @Query("select m.user.id from CommunityMember m where m.community.id = :cid and m.status = com.isteer.connect.domain.Enums.MemberStatus.APPROVED and m.muted = false")
    List<Long> unmutedMemberIds(Long cid);

    @Query("select m.user.id from CommunityMember m where m.community.id = :cid and m.status = com.isteer.connect.domain.Enums.MemberStatus.APPROVED")
    List<Long> memberIds(Long cid);
}
