package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CreateClassRequest {
    @NotNull(message = "School ID is required")
    private Long schoolId;

    @NotBlank(message = "Class name is required (Class 1 to Class 12)")
    @Size(min = 2, max = 50, message = "Class name must be between 2 and 50 characters")
    @Pattern(regexp = "^Class\\s+([1-9]|1[0-2])$", message = "Class must be between Class 1 and Class 12")
    private String className;

    @NotBlank(message = "Section is required (A, B, C, or D)")
    @Pattern(regexp = "^[A-Da-d]$", message = "Section must be A, B, C, or D")
    private String section;

    @NotBlank(message = "Academic year is required (e.g., 2026-2027)")
    @Pattern(regexp = "^\\d{4}-\\d{4}$", message = "Academic year must follow YYYY-YYYY format (e.g., 2026-2027)")
    private String academicYear;

    public CreateClassRequest() {}

    public Long getSchoolId() { return schoolId; }
    public void setSchoolId(Long schoolId) { this.schoolId = schoolId; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }
}
