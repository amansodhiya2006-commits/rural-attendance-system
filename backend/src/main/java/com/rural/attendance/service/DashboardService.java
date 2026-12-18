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
    private final HolidayService holidayService;

    public DashboardService(StudentRepository studentRepository,
                            ClassRepository classRepository,
                            UserRepository userRepository,
                            AttendanceSessionRepository sessionRepository,
                            AttendanceRecordRepository recordRepository,
                            AttendanceService attendanceService,
                            HolidayService holidayService) {
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.attendanceService = attendanceService;
        this.holidayService = holidayService;
    }

    @Transactional(readOnly = true)
    public DashboardStatsDto getDashboardStats(User currentUser) {
        LocalDate today = LocalDate.now();
        boolean isAdmin = currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole());

        long totalStudents;
        long totalClasses;
        long totalSections;
        long totalTeachers;
        long todaySessions;
        long presentCount;
        long absentCount;
        long leaveCount;
        long lateCount;
        List<SessionDto> recentDtos;

        if (isAdmin) {
            totalStudents = studentRepository.count();
            List<ClassEntity> activeClasses = classRepository.findByActive(true);
            totalSections = activeClasses.size();
            totalClasses = activeClasses.stream().map(ClassEntity::getClassName).distinct().count();
            totalTeachers = userRepository.findByRoleAndActive("ROLE_TEACHER", true).size();
            todaySessions = sessionRepository.countByAttendanceDate(today);

            presentCount = recordRepository.countTodayByStatus(today, "PRESENT");
            absentCount = recordRepository.countTodayByStatus(today, "ABSENT");
            leaveCount = recordRepository.countTodayByStatus(today, "LEAVE");
            lateCount = recordRepository.countTodayByStatus(today, "HALF_DAY") + recordRepository.countTodayByStatus(today, "LATE");

            recentDtos = sessionRepository.findAllRecentSessions().stream()
                    .limit(5)
                    .map(attendanceService::toSessionDto)
                    .collect(Collectors.toList());
        } else {
            List<ClassEntity> assignedClasses = classRepository.findClassesAssignedToTeacher(currentUser.getId());
            Set<Long> assignedIds = assignedClasses.stream()
                    .map(ClassEntity::getId)
                    .collect(Collectors.toSet());

            totalSections = assignedClasses.size();
            totalClasses = assignedClasses.stream().map(ClassEntity::getClassName).distinct().count();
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
            lateCount = assignedIds.stream()
                    .mapToLong(cid -> recordRepository.countTodayByClassAndStatus(cid, today, "HALF_DAY")
                            + recordRepository.countTodayByClassAndStatus(cid, today, "LATE"))
                    .sum();

            recentDtos = sessionRepository.findAllRecentSessions().stream()
                    .filter(s -> assignedIds.contains(s.getSchoolClass().getId()))
                    .limit(5)
                    .map(attendanceService::toSessionDto)
                    .collect(Collectors.toList());
        }

        long totalMarked = presentCount + absentCount + leaveCount + lateCount;
        double effectivePresent = presentCount + (0.5 * lateCount);
        double percentage = totalMarked > 0 ? Math.min(100.0, effectivePresent / totalMarked * 100.0) : 0.0;
        String nonWorkingReason = holidayService.getNonWorkingReason(today);

        DashboardStatsDto stats = new DashboardStatsDto();
        stats.setTodayDate(today);
        stats.setTotalStudents(totalStudents);
        stats.setTotalClasses(totalClasses);
        stats.setTotalSections(totalSections);
        stats.setTotalTeachers(totalTeachers);
        stats.setTodaySessionsCount(todaySessions);
        stats.setTodayPresentCount(presentCount);
        stats.setTodayAbsentCount(absentCount);
        stats.setTodayLeaveCount(leaveCount);
        stats.setTodayLateCount(lateCount);
        stats.setTodayAttendancePercentage(Math.round(percentage * 10.0) / 10.0);
        stats.setHolidayToday(nonWorkingReason != null);
        stats.setTodayHolidayReason(nonWorkingReason);
        stats.setRecentSessions(recentDtos);

        return stats;
    }
}
