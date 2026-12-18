package com.rural.attendance.repository;

import com.rural.attendance.entity.AttendanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {
    List<AttendanceRecord> findBySessionId(Long sessionId);
    Optional<AttendanceRecord> findBySessionIdAndStudentId(Long sessionId, Long studentId);
    Optional<AttendanceRecord> findByStudentIdAndAttendanceDate(Long studentId, LocalDate attendanceDate);
    Optional<AttendanceRecord> findByClientOperationId(String clientOperationId);

    @Query("SELECT r FROM AttendanceRecord r WHERE r.student.id = :studentId ORDER BY r.session.attendanceDate DESC")
    List<AttendanceRecord> findHistoryByStudentId(@Param("studentId") Long studentId);

    @Query("SELECT r FROM AttendanceRecord r WHERE r.student.id = :studentId AND r.session.attendanceDate BETWEEN :startDate AND :endDate")
    List<AttendanceRecord> findByStudentAndDateRange(
            @Param("studentId") Long studentId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT r FROM AttendanceRecord r WHERE r.session.schoolClass.id = :classId AND r.session.attendanceDate BETWEEN :startDate AND :endDate")
    List<AttendanceRecord> findByClassAndDateRange(
            @Param("classId") Long classId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT COUNT(r) FROM AttendanceRecord r WHERE r.session.attendanceDate = :date AND r.status = :status")
    long countTodayByStatus(@Param("date") LocalDate date, @Param("status") String status);

    @Query("SELECT COUNT(r) FROM AttendanceRecord r WHERE r.session.schoolClass.id = :classId AND r.session.attendanceDate = :date AND r.status = :status")
    long countTodayByClassAndStatus(@Param("classId") Long classId, @Param("date") LocalDate date, @Param("status") String status);

    @Modifying
    @Query("DELETE FROM AttendanceRecord r WHERE r.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
