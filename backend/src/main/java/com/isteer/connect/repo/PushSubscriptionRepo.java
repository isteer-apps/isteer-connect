package com.isteer.connect.repo;

import com.isteer.connect.domain.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepo extends JpaRepository<PushSubscription, Long> {
    Optional<PushSubscription> findByEndpoint(String endpoint);
    List<PushSubscription> findByUserIdIn(Collection<Long> ids);
    List<PushSubscription> findByUserIdInAndApp(Collection<Long> ids, String app);
    void deleteByEndpoint(String endpoint);
}
