package com.isteer.connect.repo;

import com.isteer.connect.domain.Enums;
import com.isteer.connect.domain.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UserRepo extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByUsernameIgnoreCase(String username);
    boolean existsByUsernameIgnoreCase(String username);
    boolean existsByEmailIgnoreCase(String email);

    @Query("""
        select u from User u where u.status <> com.isteer.connect.domain.Enums.UserStatus.DEACTIVATED
          and (:q = '' or lower(u.fullName) like lower(concat('%', :q, '%')) or lower(u.username) like lower(concat('%', :q, '%'))
               or lower(coalesce(u.designation,'')) like lower(concat('%', :q, '%')) or lower(coalesce(u.team,'')) like lower(concat('%', :q, '%')))
        order by u.fullName""")
    List<User> search(String q, Pageable page);

    @Query("""
        select u from User u where (:q = '' or lower(u.fullName) like lower(concat('%', :q, '%')) or lower(u.email) like lower(concat('%', :q, '%')))
        order by u.fullName""")
    List<User> adminSearch(String q, Pageable page);

    List<User> findByStatus(Enums.UserStatus status);
    long countByStatus(Enums.UserStatus status);
    List<User> findByRoleAndStatus(Enums.Role role, Enums.UserStatus status);

    @Query("select u.id from User u where u.status = com.isteer.connect.domain.Enums.UserStatus.ACTIVE")
    List<Long> activeIds();
}
