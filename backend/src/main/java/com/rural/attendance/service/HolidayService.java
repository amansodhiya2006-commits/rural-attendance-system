package com.rural.attendance.service;

import com.rural.attendance.entity.Holiday;
import com.rural.attendance.entity.School;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.HolidayRepository;
import com.rural.attendance.repository.SchoolRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;

@Service
public class HolidayService {

    private static final Set<String> VALID_TYPES = Set.of(
            "NATIONAL_HOLIDAY", "PUBLIC_HOLIDAY", "SCHOOL_VACATION", "DISCARDED_DAY"
    );

    private final HolidayRepository holidayRepository;
    private final SchoolRepository schoolRepository;

    public HolidayService(HolidayRepository holidayRepository, SchoolRepository schoolRepository) {
        this.holidayRepository = holidayRepository;
        this.schoolRepository = schoolRepository;
    }

    @Transactional(readOnly = true)
    public List<Holiday> getAllHolidays(String academicYear) {
        if (academicYear != null && !academicYear.isBlank()) {
            return holidayRepository.findByAcademicYearOrderByStartDateAsc(academicYear.trim());
        }
        return holidayRepository.findAllByOrderByStartDateAsc();
    }

    @Transactional
    public Holiday createHoliday(Holiday request, User admin) {
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new BadRequestException("Holiday title is required.");
        }
        if (request.getStartDate() == null) {
            throw new BadRequestException("Start date is required.");
        }
        LocalDate end = request.getEndDate() != null ? request.getEndDate() : request.getStartDate();
        if (end.isBefore(request.getStartDate())) {
            throw new BadRequestException("End date cannot be before start date.");
        }
        String type = request.getHolidayType() != null ? request.getHolidayType().trim().toUpperCase() : "PUBLIC_HOLIDAY";
        if (!VALID_TYPES.contains(type)) {
            throw new BadRequestException("Invalid holiday type: " + type);
        }

        Holiday h = new Holiday();
        h.setTitle(request.getTitle().trim());
        h.setStartDate(request.getStartDate());
        h.setEndDate(end);
        h.setHolidayType(type);
        h.setAcademicYear(
                (request.getAcademicYear() != null && !request.getAcademicYear().isBlank())
                        ? request.getAcademicYear().trim()
                        : getSchoolSettings().getActiveAcademicYear()
        );
        h.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        h.setCreatedBy(admin);
        return holidayRepository.save(h);
    }

    @Transactional
    public Holiday updateHoliday(Long id, Holiday request) {
        Holiday existing = holidayRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found with id: " + id));
        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            existing.setTitle(request.getTitle().trim());
        }
        if (request.getStartDate() != null) {
            existing.setStartDate(request.getStartDate());
        }
        if (request.getEndDate() != null) {
            if (request.getEndDate().isBefore(existing.getStartDate())) {
                throw new BadRequestException("End date cannot be before start date.");
            }
            existing.setEndDate(request.getEndDate());
        }
        if (request.getHolidayType() != null && !request.getHolidayType().isBlank()) {
            String type = request.getHolidayType().trim().toUpperCase();
            if (!VALID_TYPES.contains(type)) {
                throw new BadRequestException("Invalid holiday type: " + type);
            }
            existing.setHolidayType(type);
        }
        if (request.getDescription() != null) {
            existing.setDescription(request.getDescription().trim());
        }
        return holidayRepository.save(existing);
    }

    @Transactional
    public void deleteHoliday(Long id) {
        Holiday existing = holidayRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found with id: " + id));
        holidayRepository.delete(existing);
    }

    @Transactional(readOnly = true)
    public School getSchoolSettings() {
        return schoolRepository.findAll().stream().findFirst().orElseGet(() -> {
            School fallback = new School();
            fallback.setId(1L);
            fallback.setSchoolName("Government Adarsh Rural School");
            fallback.setSchoolCode("GARS-101");
            fallback.setWeeklyOffDays("SUNDAY");
            fallback.setActiveAcademicYear("2026-2027");
            return fallback;
        });
    }

    @Transactional
    public School updateSchoolSettings(School updates) {
        School school = schoolRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("School configuration record not found"));

        if (updates.getSchoolName() != null && !updates.getSchoolName().isBlank()) {
            school.setSchoolName(updates.getSchoolName().trim());
        }
        if (updates.getAddress() != null) school.setAddress(updates.getAddress().trim());
        if (updates.getDistrict() != null) school.setDistrict(updates.getDistrict().trim());
        if (updates.getState() != null) school.setState(updates.getState().trim());
        if (updates.getContactNumber() != null && !updates.getContactNumber().isBlank()) {
            String phone = updates.getContactNumber().trim();
            if (!phone.matches("^[6-9]\\d{9}$")) {
                throw new BadRequestException("School contact number must be exactly 10 digits starting with 6-9.");
            }
            school.setContactNumber(phone);
        }
        if (updates.getWeeklyOffDays() != null && !updates.getWeeklyOffDays().isBlank()) {
            school.setWeeklyOffDays(updates.getWeeklyOffDays().trim().toUpperCase());
        }
        if (updates.getActiveAcademicYear() != null && !updates.getActiveAcademicYear().isBlank()) {
            school.setActiveAcademicYear(updates.getActiveAcademicYear().trim());
        }
        return schoolRepository.save(school);
    }

    public Set<DayOfWeek> getWeeklyOffDaysSet() {
        School school = getSchoolSettings();
        String raw = school.getWeeklyOffDays() != null ? school.getWeeklyOffDays() : "SUNDAY";
        Set<DayOfWeek> result = new HashSet<>();
        for (String token : raw.split(",")) {
            String trimmed = token.trim().toUpperCase();
            if (!trimmed.isEmpty()) {
                try {
                    result.add(DayOfWeek.valueOf(trimmed));
                } catch (IllegalArgumentException ignored) {
                }
            }
        }
        if (result.isEmpty()) {
            result.add(DayOfWeek.SUNDAY);
        }
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkDateStatus(LocalDate date) {
        LocalDate target = date != null ? date : LocalDate.now();
        Set<DayOfWeek> weeklyOffs = getWeeklyOffDaysSet();
        boolean isWeeklyOff = weeklyOffs.contains(target.getDayOfWeek());
        List<Holiday> covering = holidayRepository.findHolidaysCoveringDate(target);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("date", target.toString());
        res.put("isWeeklyOff", isWeeklyOff);
        res.put("isHoliday", !covering.isEmpty());
        res.put("isNonWorkingDay", isWeeklyOff || !covering.isEmpty());
        if (!covering.isEmpty()) {
            Holiday first = covering.get(0);
            res.put("title", first.getTitle());
            res.put("holidayType", first.getHolidayType());
            res.put("reason", first.getTitle() + " (" + first.getHolidayType().replace('_', ' ') + ")");
        } else if (isWeeklyOff) {
            res.put("title", target.getDayOfWeek().name() + " Weekly Off");
            res.put("holidayType", "WEEKLY_OFF");
            res.put("reason", "Weekly Off (" + target.getDayOfWeek().name() + ")");
        } else {
            res.put("title", null);
            res.put("holidayType", "WORKING_DAY");
            res.put("reason", null);
        }
        return res;
    }

    @Transactional(readOnly = true)
    public String getNonWorkingReason(LocalDate date) {
        if (date == null) return null;
        if (getWeeklyOffDaysSet().contains(date.getDayOfWeek())) {
            return "Weekly Off (" + date.getDayOfWeek().name() + ")";
        }
        List<Holiday> covering = holidayRepository.findHolidaysCoveringDate(date);
        if (!covering.isEmpty()) {
            Holiday h = covering.get(0);
            return h.getTitle() + " (" + h.getHolidayType().replace('_', ' ') + ")";
        }
        return null;
    }

    @Transactional(readOnly = true)
    public boolean isWorkingDay(LocalDate date) {
        return getNonWorkingReason(date) == null;
    }

    @Transactional(readOnly = true)
    public int countWorkingDays(LocalDate startDate, LocalDate endDate) {
        if (startDate == null || endDate == null) return 0;
        LocalDate today = LocalDate.now();
        LocalDate effectiveEnd = endDate.isAfter(today) ? today : endDate;
        if (effectiveEnd.isBefore(startDate)) return 0;

        Set<DayOfWeek> weeklyOffs = getWeeklyOffDaysSet();
        List<Holiday> holidays = holidayRepository.findHolidaysOverlappingRange(startDate, effectiveEnd);

        int count = 0;
        LocalDate cursor = startDate;
        while (!cursor.isAfter(effectiveEnd)) {
            if (!weeklyOffs.contains(cursor.getDayOfWeek())) {
                final LocalDate d = cursor;
                boolean isHol = holidays.stream()
                        .anyMatch(h -> !d.isBefore(h.getStartDate()) && !d.isAfter(h.getEndDate()));
                if (!isHol) {
                    count++;
                }
            }
            cursor = cursor.plusDays(1);
        }
        return count;
    }
}
