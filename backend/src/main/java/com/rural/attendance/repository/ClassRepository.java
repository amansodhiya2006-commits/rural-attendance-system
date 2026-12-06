package com.rural.attendance.repository;

import com.rural.attendance.entity.ClassEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassRepository extends JpaRepository<ClassEntity, Long> {
    List<ClassEntity> findByActive(Boolean active);
    
    Optional<ClassEntity> findBySchoolIdAndClassNameAndSectionAndAcademicYear(
            Long schoolId, String className, String section, String academicYear
    );

    @Query("SELECT c FROM ClassEntity c JOIN TeacherClassAssignment tca ON tca.schoolClass.id = c.id WHERE tca.teacher.id = :teacherId AND c.active = true")
    List<ClassEntity> findClassesAssignedToTeacher(@Param("teacherId") Long teacherId);
}
