package com.rural.attendance.dto;

import java.time.LocalDate;
import java.util.List;

public class DashboardStatsDto {
    private LocalDate todayDate;
    private long totalStudents;
    private long totalClasses;
    private long totalSections;
    private long totalTeachers;
    private long todaySessionsCount;
    private long todayPresentCount;
    private long todayAbsentCount;
    private long todayLeaveCount;
    private long todayLateCount;
    private double todayAttendancePercentage;
    private boolean holidayToday;
    private String todayHolidayReason;
    private List<SessionDto> recentSessions;

    public DashboardStatsDto() {
        this.todayDate = LocalDate.now();
    }

    public LocalDate getTodayDate() { return todayDate; }
    public void setTodayDate(LocalDate todayDate) { this.todayDate = todayDate; }

    public long getTotalStudents() { return totalStudents; }
    public void setTotalStudents(long totalStudents) { this.totalStudents = totalStudents; }

    public long getTotalClasses() { return totalClasses; }
    public void setTotalClasses(long totalClasses) { this.totalClasses = totalClasses; }

    public long getTotalSections() { return totalSections; }
    public void setTotalSections(long totalSections) { this.totalSections = totalSections; }

    public long getTotalTeachers() { return totalTeachers; }
    public void setTotalTeachers(long totalTeachers) { this.totalTeachers = totalTeachers; }

    public long getTodaySessionsCount() { return todaySessionsCount; }
    public void setTodaySessionsCount(long todaySessionsCount) { this.todaySessionsCount = todaySessionsCount; }

    public long getTodayPresentCount() { return todayPresentCount; }
    public void setTodayPresentCount(long todayPresentCount) { this.todayPresentCount = todayPresentCount; }

    public long getTodayAbsentCount() { return todayAbsentCount; }
    public void setTodayAbsentCount(long todayAbsentCount) { this.todayAbsentCount = todayAbsentCount; }

    public long getTodayLeaveCount() { return todayLeaveCount; }
    public void setTodayLeaveCount(long todayLeaveCount) { this.todayLeaveCount = todayLeaveCount; }

    public long getTodayLateCount() { return todayLateCount; }
    public void setTodayLateCount(long todayLateCount) { this.todayLateCount = todayLateCount; }

    public double getTodayAttendancePercentage() { return todayAttendancePercentage; }
    public void setTodayAttendancePercentage(double todayAttendancePercentage) { this.todayAttendancePercentage = todayAttendancePercentage; }

    public boolean isHolidayToday() { return holidayToday; }
    public void setHolidayToday(boolean holidayToday) { this.holidayToday = holidayToday; }

    public String getTodayHolidayReason() { return todayHolidayReason; }
    public void setTodayHolidayReason(String todayHolidayReason) { this.todayHolidayReason = todayHolidayReason; }

    public List<SessionDto> getRecentSessions() { return recentSessions; }
    public void setRecentSessions(List<SessionDto> recentSessions) { this.recentSessions = recentSessions; }
}
