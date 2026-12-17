package com.rural.attendance.repository;

import com.rural.attendance.entity.AcademicYear;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AcademicYearRepository extends JpaRepository<AcademicYear, Long> {
    Optional<AcademicYear> findByYearCode(String yearCode);
    Optional<AcademicYear> findFirstByIsActiveTrue();
    List<AcademicYear> findAllByOrderByStartDateDesc();
    boolean existsByYearCode(String yearCode);
}
