package com.rural.attendance.repository;

import com.rural.attendance.entity.AttendanceCorrectionRequestEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttendanceCorrectionRequestRepository extends JpaRepository<AttendanceCorrectionRequestEntity, Long> {
    List<AttendanceCorrectionRequestEntity> findAllByOrderByCreatedAtDesc();
    List<AttendanceCorrectionRequestEntity> findByStatusOrderByCreatedAtDesc(String status);
    List<AttendanceCorrectionRequestEntity> findByRequestedByIdOrderByCreatedAtDesc(Long userId);
    boolean existsByRecordIdAndStatus(Long recordId, String status);

    @Modifying
    @Query("DELETE FROM AttendanceCorrectionRequestEntity c WHERE c.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
