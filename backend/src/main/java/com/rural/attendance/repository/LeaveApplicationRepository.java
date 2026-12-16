package com.rural.attendance.repository;

import com.rural.attendance.entity.LeaveApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface LeaveApplicationRepository extends JpaRepository<LeaveApplication, Long> {
    List<LeaveApplication> findAllByOrderByCreatedAtDesc();
    List<LeaveApplication> findByStatusOrderByCreatedAtDesc(String status);
    List<LeaveApplication> findBySchoolClassIdInOrderByCreatedAtDesc(List<Long> classIds);
    List<LeaveApplication> findBySchoolClassIdInAndStatusOrderByCreatedAtDesc(List<Long> classIds, String status);

    @Query("SELECT l FROM LeaveApplication l WHERE l.schoolClass.id = :classId AND :targetDate BETWEEN l.startDate AND l.endDate ORDER BY l.createdAt DESC")
    List<LeaveApplication> findForClassOnDate(@Param("classId") Long classId, @Param("targetDate") LocalDate targetDate);

    @Query("SELECT l FROM LeaveApplication l WHERE l.student.id = :studentId AND :targetDate BETWEEN l.startDate AND l.endDate ORDER BY l.createdAt DESC")
    List<LeaveApplication> findForStudentOnDate(@Param("studentId") Long studentId, @Param("targetDate") LocalDate targetDate);

    @Modifying
    @Query("DELETE FROM LeaveApplication l WHERE l.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
