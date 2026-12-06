package com.rural.attendance.dto;

import java.util.List;

public class ClassDto {
    private Long id;
    private Long schoolId;
    private String schoolName;
    private String className;
    private String section;
    private String academicYear;
    private Boolean active;
    private long studentCount;
    private List<UserProfileDto> assignedTeachers;

    public ClassDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getSchoolId() { return schoolId; }
    public void setSchoolId(Long schoolId) { this.schoolId = schoolId; }

    public String getSchoolName() { return schoolName; }
    public void setSchoolName(String schoolName) { this.schoolName = schoolName; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }

    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }

    public long getStudentCount() { return studentCount; }
    public void setStudentCount(long studentCount) { this.studentCount = studentCount; }

    public List<UserProfileDto> getAssignedTeachers() { return assignedTeachers; }
    public void setAssignedTeachers(List<UserProfileDto> assignedTeachers) { this.assignedTeachers = assignedTeachers; }
}
