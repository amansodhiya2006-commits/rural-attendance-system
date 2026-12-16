package com.rural.attendance.repository;

import com.rural.attendance.entity.AttendanceAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttendanceAuditLogRepository extends JpaRepository<AttendanceAuditLog, Long> {
    List<AttendanceAuditLog> findByAttendanceRecordIdOrderByChangeTimestampDesc(Long attendanceRecordId);

    @Query("SELECT l FROM AttendanceAuditLog l WHERE l.attendanceRecord.session.id = :sessionId ORDER BY l.changeTimestamp DESC")
    List<AttendanceAuditLog> findBySessionId(@Param("sessionId") Long sessionId);

    @Modifying
    @Query("DELETE FROM AttendanceAuditLog l WHERE l.attendanceRecord.id IN (SELECT r.id FROM AttendanceRecord r WHERE r.student.id = :studentId)")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
