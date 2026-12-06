package com.rural.attendance.service;

import com.rural.attendance.dto.DashboardStatsDto;
import com.rural.attendance.dto.SessionDto;
import com.rural.attendance.entity.AttendanceSession;
import com.rural.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final StudentRepository studentRepository;
    private final ClassRepository classRepository;
    private final UserRepository userRepository;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceService attendanceService;

    public DashboardService(StudentRepository studentRepository,
                            ClassRepository classRepository,
                            UserRepository userRepository,
                            AttendanceSessionRepository sessionRepository,
                            AttendanceRecordRepository recordRepository,
                            AttendanceService attendanceService) {
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.attendanceService = attendanceService;
    }

    @Transactional(readOnly = true)
    public DashboardStatsDto getDashboardStats() {
        LocalDate today = LocalDate.now();

        long totalStudents = studentRepository.count();
        long totalClasses = classRepository.findByActive(true).size();
        long totalTeachers = userRepository.findByRoleAndActive("ROLE_TEACHER", true).size();
        long todaySessions = sessionRepository.countByAttendanceDate(today);

        long presentCount = recordRepository.countTodayByStatus(today, "PRESENT");
        long absentCount = recordRepository.countTodayByStatus(today, "ABSENT");
        long leaveCount = recordRepository.countTodayByStatus(today, "LEAVE");
        long totalMarked = presentCount + absentCount + leaveCount;

        double percentage = totalMarked > 0 ? ((double) presentCount / totalMarked * 100.0) : 0.0;

        List<AttendanceSession> recent = sessionRepository.findAllRecentSessions();
        List<SessionDto> recentDtos = recent.stream()
                .limit(5)
                .map(attendanceService::toSessionDto)
                .collect(Collectors.toList());

        DashboardStatsDto stats = new DashboardStatsDto();
        stats.setTodayDate(today);
        stats.setTotalStudents(totalStudents);
        stats.setTotalClasses(totalClasses);
        stats.setTotalTeachers(totalTeachers);
        stats.setTodaySessionsCount(todaySessions);
        stats.setTodayPresentCount(presentCount);
        stats.setTodayAbsentCount(absentCount);
        stats.setTodayLeaveCount(leaveCount);
        stats.setTodayAttendancePercentage(Math.round(percentage * 10.0) / 10.0);
        stats.setRecentSessions(recentDtos);

        return stats;
    }
}
