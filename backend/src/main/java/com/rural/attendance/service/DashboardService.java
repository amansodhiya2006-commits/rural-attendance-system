package com.rural.attendance.service;

import com.rural.attendance.dto.DashboardStatsDto;
import com.rural.attendance.dto.SessionDto;
import com.rural.attendance.entity.AttendanceSession;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.User;
import com.rural.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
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
    public DashboardStatsDto getDashboardStats(User currentUser) {
        LocalDate today = LocalDate.now();
        boolean isAdmin = currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole());

        long totalStudents;
        long totalClasses;
        long totalTeachers;
        long todaySessions;
        long presentCount;
        long absentCount;
        long leaveCount;
        List<SessionDto> recentDtos;

        if (isAdmin) {
            totalStudents = studentRepository.count();
            totalClasses = classRepository.findByActive(true).size();
            totalTeachers = userRepository.findByRoleAndActive("ROLE_TEACHER", true).size();
            todaySessions = sessionRepository.countByAttendanceDate(today);

            presentCount = recordRepository.countTodayByStatus(today, "PRESENT");
            absentCount = recordRepository.countTodayByStatus(today, "ABSENT");
            leaveCount = recordRepository.countTodayByStatus(today, "LEAVE");

            recentDtos = sessionRepository.findAllRecentSessions().stream()
                    .limit(5)
                    .map(attendanceService::toSessionDto)
                    .collect(Collectors.toList());
        } else {
            List<ClassEntity> assignedClasses = classRepository.findClassesAssignedToTeacher(currentUser.getId());
            Set<Long> assignedIds = assignedClasses.stream()
                    .map(ClassEntity::getId)
                    .collect(Collectors.toSet());

            totalClasses = assignedClasses.size();
            totalStudents = assignedClasses.stream()
                    .mapToLong(c -> studentRepository.countBySchoolClassIdAndActive(c.getId(), true))
                    .sum();
            totalTeachers = 1;

            todaySessions = sessionRepository.findByAttendanceDate(today).stream()
                    .filter(s -> assignedIds.contains(s.getSchoolClass().getId()))
                    .count();

            presentCount = assignedIds.stream()
                    .mapToLong(cid -> recordRepository.countTodayByClassAndStatus(cid, today, "PRESENT"))
                    .sum();
            absentCount = assignedIds.stream()
                    .mapToLong(cid -> recordRepository.countTodayByClassAndStatus(cid, today, "ABSENT"))
                    .sum();
            leaveCount = assignedIds.stream()
                    .mapToLong(cid -> recordRepository.countTodayByClassAndStatus(cid, today, "LEAVE"))
                    .sum();

            recentDtos = sessionRepository.findAllRecentSessions().stream()
                    .filter(s -> assignedIds.contains(s.getSchoolClass().getId()))
                    .limit(5)
                    .map(attendanceService::toSessionDto)
                    .collect(Collectors.toList());
        }

        long totalMarked = presentCount + absentCount + leaveCount;
        double percentage = totalMarked > 0 ? ((double) presentCount / totalMarked * 100.0) : 0.0;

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
