package com.rural.attendance.repository;

import com.rural.attendance.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    Optional<User> findByTeacherCode(String teacherCode);
    Optional<User> findByUsernameOrEmail(String username, String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
    boolean existsByTeacherCode(String teacherCode);
    List<User> findByRole(String role);
    List<User> findByRoleAndActive(String role, Boolean active);

    @Query("SELECT u FROM User u WHERE REPLACE(REPLACE(REPLACE(COALESCE(u.phoneNumber, ''), ' ', ''), '-', ''), '+91', '') = :normalizedPhone")
    Optional<User> findByNormalizedPhoneNumber(@Param("normalizedPhone") String normalizedPhone);
}
