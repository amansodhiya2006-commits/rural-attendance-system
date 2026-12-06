package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class CreateClassRequest {
    @NotNull(message = "School ID is required")
    private Long schoolId;

    @NotBlank(message = "Class name is required (e.g., Class 5)")
    private String className;

    @NotBlank(message = "Section is required (e.g., A)")
    private String section;

    @NotBlank(message = "Academic year is required (e.g., 2026-2027)")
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
