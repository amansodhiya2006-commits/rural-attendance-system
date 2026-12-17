package com.rural.attendance.repository;

import com.rural.attendance.entity.GuardianNotice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GuardianNoticeRepository extends JpaRepository<GuardianNotice, Long> {
    List<GuardianNotice> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    List<GuardianNotice> findBySchoolClassIdOrderByCreatedAtDesc(Long classId);
    List<GuardianNotice> findAllByOrderByCreatedAtDesc();

    @Modifying
    @Query("DELETE FROM GuardianNotice n WHERE n.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
