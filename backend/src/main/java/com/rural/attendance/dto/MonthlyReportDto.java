package com.rural.attendance.dto;

import java.util.List;

public class MonthlyReportDto {
    private int year;
    private int month;
    private String academicYear;
    private Long classId;
    private String className;
    private String section;
    private int totalWorkingDays; // Number of attendance sessions conducted in month or session
    private double overallClassPercentage;
    private double thresholdPercentage = 50.0; // Default 50% threshold
    private Double minPercentage;
    private Double maxPercentage;
    private int matchingStudentsCount;
    private int totalEnrolledCount;
    private List<StudentMonthlySummaryDto> studentSummaries;

    public MonthlyReportDto() {}

    public int getYear() { return year; }
    public void setYear(int year) { this.year = year; }

    public int getMonth() { return month; }
    public void setMonth(int month) { this.month = month; }

    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public int getTotalWorkingDays() { return totalWorkingDays; }
    public void setTotalWorkingDays(int totalWorkingDays) { this.totalWorkingDays = totalWorkingDays; }

    public double getOverallClassPercentage() { return overallClassPercentage; }
    public void setOverallClassPercentage(double overallClassPercentage) { this.overallClassPercentage = overallClassPercentage; }

    public double getThresholdPercentage() { return thresholdPercentage; }
    public void setThresholdPercentage(double thresholdPercentage) { this.thresholdPercentage = thresholdPercentage; }

    public Double getMinPercentage() { return minPercentage; }
    public void setMinPercentage(Double minPercentage) { this.minPercentage = minPercentage; }

    public Double getMaxPercentage() { return maxPercentage; }
    public void setMaxPercentage(Double maxPercentage) { this.maxPercentage = maxPercentage; }

    public int getMatchingStudentsCount() { return matchingStudentsCount; }
    public void setMatchingStudentsCount(int matchingStudentsCount) { this.matchingStudentsCount = matchingStudentsCount; }

    public int getTotalEnrolledCount() { return totalEnrolledCount; }
    public void setTotalEnrolledCount(int totalEnrolledCount) { this.totalEnrolledCount = totalEnrolledCount; }

    public List<StudentMonthlySummaryDto> getStudentSummaries() { return studentSummaries; }
    public void setStudentSummaries(List<StudentMonthlySummaryDto> studentSummaries) { this.studentSummaries = studentSummaries; }
}
