package com.rural.attendance.repository;

import com.rural.attendance.entity.Holiday;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface HolidayRepository extends JpaRepository<Holiday, Long> {
    List<Holiday> findAllByOrderByStartDateAsc();
    List<Holiday> findByAcademicYearOrderByStartDateAsc(String academicYear);

    @Query("SELECT h FROM Holiday h WHERE :targetDate BETWEEN h.startDate AND h.endDate ORDER BY h.startDate ASC")
    List<Holiday> findHolidaysCoveringDate(@Param("targetDate") LocalDate targetDate);

    @Query("SELECT h FROM Holiday h WHERE h.endDate >= :startDate AND h.startDate <= :endDate ORDER BY h.startDate ASC")
    List<Holiday> findHolidaysOverlappingRange(@Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);
}
