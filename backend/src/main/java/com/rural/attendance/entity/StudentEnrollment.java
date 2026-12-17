package com.rural.attendance.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "student_enrollments", uniqueConstraints = {
    @UniqueConstraint(name = "uk_student_academic_year", columnNames = {"student_id", "academic_year"})
})
public class StudentEnrollment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "class_id", nullable = false)
    private ClassEntity schoolClass;

    @Column(name = "academic_year", nullable = false, length = 20)
    private String academicYear;

    @Column(name = "roll_number", length = 20)
    private String rollNumber;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE"; // ACTIVE, PROMOTED, TRANSFERRED

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "promoted_from_class_id")
    private ClassEntity promotedFromClass;

    @Column(name = "enrolled_at", updatable = false)
    private LocalDateTime enrolledAt = LocalDateTime.now();

    public StudentEnrollment() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Student getStudent() { return student; }
    public void setStudent(Student student) { this.student = student; }

    public ClassEntity getSchoolClass() { return schoolClass; }
    public void setSchoolClass(ClassEntity schoolClass) { this.schoolClass = schoolClass; }

    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }

    public String getRollNumber() { return rollNumber; }
    public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public ClassEntity getPromotedFromClass() { return promotedFromClass; }
    public void setPromotedFromClass(ClassEntity promotedFromClass) { this.promotedFromClass = promotedFromClass; }

    public LocalDateTime getEnrolledAt() { return enrolledAt; }
    public void setEnrolledAt(LocalDateTime enrolledAt) { this.enrolledAt = enrolledAt; }
}
