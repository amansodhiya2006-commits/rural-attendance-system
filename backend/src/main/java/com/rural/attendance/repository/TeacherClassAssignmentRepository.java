package com.rural.attendance.repository;

import com.rural.attendance.entity.TeacherClassAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TeacherClassAssignmentRepository extends JpaRepository<TeacherClassAssignment, Long> {
    List<TeacherClassAssignment> findByTeacherId(Long teacherId);
    List<TeacherClassAssignment> findBySchoolClassId(Long classId);
    Optional<TeacherClassAssignment> findByTeacherIdAndSchoolClassIdAndAcademicYear(Long teacherId, Long classId, String academicYear);
    boolean existsByTeacherIdAndSchoolClassId(Long teacherId, Long classId);
    void deleteBySchoolClassId(Long classId);
    void deleteByTeacherId(Long teacherId);
}
