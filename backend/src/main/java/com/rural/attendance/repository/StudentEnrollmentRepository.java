package com.rural.attendance.repository;

import com.rural.attendance.entity.StudentEnrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, Long> {
    Optional<StudentEnrollment> findByStudentIdAndAcademicYear(Long studentId, String academicYear);
    List<StudentEnrollment> findByAcademicYear(String academicYear);
    List<StudentEnrollment> findByStudentIdOrderByAcademicYearDesc(Long studentId);
    List<StudentEnrollment> findBySchoolClassIdAndAcademicYear(Long classId, String academicYear);

    @Modifying
    @Query("DELETE FROM StudentEnrollment e WHERE e.student.id = :studentId")
    void deleteByStudentId(@Param("studentId") Long studentId);
}
