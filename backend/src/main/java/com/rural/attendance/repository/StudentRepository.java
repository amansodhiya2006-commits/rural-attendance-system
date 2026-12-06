package com.rural.attendance.repository;

import com.rural.attendance.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {
    List<Student> findBySchoolClassIdAndActive(Long classId, Boolean active);
    List<Student> findBySchoolClassId(Long classId);
    Optional<Student> findByQrCodeUuid(String qrCodeUuid);
    Optional<Student> findByAdmissionNumber(String admissionNumber);
    boolean existsByAdmissionNumber(String admissionNumber);
    boolean existsByQrCodeUuid(String qrCodeUuid);
    long countBySchoolClassIdAndActive(Long classId, Boolean active);

    @Query("SELECT s FROM Student s WHERE " +
           "(:classId IS NULL OR s.schoolClass.id = :classId) AND " +
           "(:query IS NULL OR LOWER(s.fullName) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(s.admissionNumber) LIKE LOWER(CONCAT('%', :query, '%'))) AND " +
           "(:active IS NULL OR s.active = :active)")
    List<Student> searchStudents(@Param("classId") Long classId, @Param("query") String query, @Param("active") Boolean active);
}
