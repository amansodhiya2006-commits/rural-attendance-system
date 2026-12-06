package com.rural.attendance.repository;

import com.rural.attendance.entity.AttendanceSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, Long> {
    Optional<AttendanceSession> findBySchoolClassIdAndAttendanceDateAndPeriod(Long classId, LocalDate date, String period);
    Optional<AttendanceSession> findByClientSessionId(String clientSessionId);
    
    List<AttendanceSession> findBySchoolClassIdAndAttendanceDateBetween(Long classId, LocalDate startDate, LocalDate endDate);
    List<AttendanceSession> findBySchoolClassIdAndAttendanceDate(Long classId, LocalDate date);
    List<AttendanceSession> findByAttendanceDate(LocalDate date);

    @Query("SELECT s FROM AttendanceSession s WHERE s.schoolClass.id = :classId ORDER BY s.attendanceDate DESC, s.id DESC")
    List<AttendanceSession> findRecentSessionsByClass(@Param("classId") Long classId);

    @Query("SELECT s FROM AttendanceSession s ORDER BY s.attendanceDate DESC, s.id DESC")
    List<AttendanceSession> findAllRecentSessions();

    long countByAttendanceDate(LocalDate date);
}
