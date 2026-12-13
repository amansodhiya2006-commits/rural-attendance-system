package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CreateClassRequest {
    @NotNull(message = "School ID is required")
    private Long schoolId;

    @NotBlank(message = "Class name is required (e.g., Class 5)")
    @Size(min = 2, max = 50, message = "Class name must be between 2 and 50 characters")
    @Pattern(regexp = "^[A-Za-z0-9 -]+$", message = "Class name must contain only letters, numbers, spaces, or hyphens")
    private String className;

    @NotBlank(message = "Section is required (e.g., A)")
    @Pattern(regexp = "^[A-Za-z0-9]{1,5}$", message = "Section must be 1 to 5 alphanumeric characters")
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
