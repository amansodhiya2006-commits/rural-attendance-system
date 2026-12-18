package com.rural.attendance.service;

import com.rural.attendance.entity.*;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ConflictException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AcademicYearService {

    private final AcademicYearRepository academicYearRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final ClassRepository classRepository;
    private final SchoolRepository schoolRepository;

    public AcademicYearService(AcademicYearRepository academicYearRepository,
                               StudentEnrollmentRepository enrollmentRepository,
                               StudentRepository studentRepository,
                               ClassRepository classRepository,
                               SchoolRepository schoolRepository) {
        this.academicYearRepository = academicYearRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.schoolRepository = schoolRepository;
    }

    @Transactional(readOnly = true)
    public List<AcademicYear> getAllAcademicYears() {
        return academicYearRepository.findAllByOrderByStartDateDesc();
    }

    @Transactional
    public AcademicYear createAcademicYear(AcademicYear req) {
        if (req.getYearCode() == null || !req.getYearCode().trim().matches("^\\d{4}-\\d{4}$")) {
            throw new BadRequestException("Academic year code must follow YYYY-YYYY format (e.g. 2027-2028)");
        }
        String code = req.getYearCode().trim();
        if (academicYearRepository.existsByYearCode(code)) {
            throw new ConflictException("Academic year already exists: " + code);
        }
        if (req.getStartDate() == null || req.getEndDate() == null || req.getEndDate().isBefore(req.getStartDate())) {
            throw new BadRequestException("Valid start and end dates are required.");
        }
        AcademicYear year = new AcademicYear();
        year.setYearCode(code);
        year.setStartDate(req.getStartDate());
        year.setEndDate(req.getEndDate());
        if (Boolean.TRUE.equals(req.getIsActive())) {
            if (req.getEndDate().isBefore(LocalDate.now())) {
                throw new BadRequestException("Past academic session (" + code + ") cannot be set as active; only current or future sessions can be activated.");
            }
            year.setIsActive(true);
        } else {
            year.setIsActive(false);
        }
        AcademicYear saved = academicYearRepository.save(year);
        if (Boolean.TRUE.equals(saved.getIsActive())) {
            setActiveAcademicYear(saved.getId());
        }
        return saved;
    }

    @Transactional
    public AcademicYear setActiveAcademicYear(Long id) {
        AcademicYear target = academicYearRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Academic year not found with id: " + id));
        if (target.getEndDate() != null && target.getEndDate().isBefore(LocalDate.now())) {
            throw new BadRequestException("Past academic session (" + target.getYearCode() + ") cannot be set as active; only current or future academic sessions can be activated.");
        }
        List<AcademicYear> all = academicYearRepository.findAll();
        for (AcademicYear y : all) {
            y.setIsActive(y.getId().equals(id));
        }
        academicYearRepository.saveAll(all);

        schoolRepository.findAll().stream().findFirst().ifPresent(s -> {
            s.setActiveAcademicYear(target.getYearCode());
            schoolRepository.save(s);
        });
        return target;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getEnrollments(String academicYear, Long classId) {
        List<StudentEnrollment> list = (classId != null && academicYear != null && !academicYear.isBlank())
                ? enrollmentRepository.findBySchoolClassIdAndAcademicYear(classId, academicYear)
                : (academicYear != null && !academicYear.isBlank()
                    ? enrollmentRepository.findByAcademicYear(academicYear)
                    : enrollmentRepository.findAll());

        return list.stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId());
            m.put("studentId", e.getStudent().getId());
            m.put("studentName", e.getStudent().getFullName());
            m.put("scholarNumber", e.getStudent().getAdmissionNumber());
            m.put("classId", e.getSchoolClass().getId());
            m.put("className", e.getSchoolClass().getClassName());
            m.put("section", e.getSchoolClass().getSection());
            m.put("academicYear", e.getAcademicYear());
            m.put("rollNumber", e.getRollNumber());
            m.put("status", e.getStatus());
            m.put("promotedFromClass", e.getPromotedFromClass() != null
                    ? e.getPromotedFromClass().getClassName() + " - " + e.getPromotedFromClass().getSection()
                    : null);
            return m;
        }).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> promoteStudents(Long sourceClassId, Long targetClassId, String targetAcademicYear, List<Long> studentIds) {
        if (targetAcademicYear == null || !targetAcademicYear.trim().matches("^\\d{4}-\\d{4}$")) {
            throw new BadRequestException("Target academic year must follow YYYY-YYYY format.");
        }
        String yearCode = targetAcademicYear.trim();
        ClassEntity sourceClass = sourceClassId != null
                ? classRepository.findById(sourceClassId)
                    .orElseThrow(() -> new ResourceNotFoundException("Source class not found"))
                : null;
        ClassEntity targetClass = classRepository.findById(targetClassId)
                .orElseThrow(() -> new ResourceNotFoundException("Target class not found"));

        List<Student> candidates;
        if (studentIds != null && !studentIds.isEmpty()) {
            candidates = studentRepository.findAllById(studentIds);
        } else if (sourceClass != null) {
            candidates = studentRepository.findBySchoolClassIdAndActive(sourceClass.getId(), true);
        } else {
            throw new BadRequestException("Provide either sourceClassId or specific studentIds to promote.");
        }

        int promotedCount = 0;
        int skippedCount = 0;
        List<String> skippedReasons = new ArrayList<>();

        for (Student st : candidates) {
            if ("TRANSFERRED".equalsIgnoreCase(st.getStudentStatus())) {
                skippedCount++;
                skippedReasons.add(st.getFullName() + " is marked TRANSFERRED.");
                continue;
            }
            if (enrollmentRepository.findByStudentIdAndAcademicYear(st.getId(), yearCode).isPresent()) {
                skippedCount++;
                skippedReasons.add(st.getFullName() + " already enrolled for " + yearCode);
                continue;
            }

            // Mark previous enrollment as PROMOTED while preserving history
            ClassEntity previousClass = st.getSchoolClass();
            if (previousClass != null) {
                enrollmentRepository.findByStudentIdAndAcademicYear(st.getId(), st.getAcademicYear())
                        .ifPresent(oldEnr -> {
                            oldEnr.setStatus("PROMOTED");
                            enrollmentRepository.save(oldEnr);
                        });
            }

            // Ensure target roll number does not collide in target class section
            String roll = st.getRollNumber();
            if (roll != null && !roll.isBlank() && studentRepository.existsBySchoolClassIdAndRollNumber(targetClass.getId(), roll)) {
                roll = null;
            }

            StudentEnrollment newEnr = new StudentEnrollment();
            newEnr.setStudent(st);
            newEnr.setSchoolClass(targetClass);
            newEnr.setAcademicYear(yearCode);
            newEnr.setRollNumber(roll);
            newEnr.setStatus("ACTIVE");
            newEnr.setPromotedFromClass(previousClass);
            enrollmentRepository.save(newEnr);

            st.setSchoolClass(targetClass);
            st.setAcademicYear(yearCode);
            st.setRollNumber(roll);
            st.setActive(true);
            st.setStudentStatus("ACTIVE");
            studentRepository.save(st);
            promotedCount++;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("promotedCount", promotedCount);
        result.put("skippedCount", skippedCount);
        result.put("skippedReasons", skippedReasons);
        result.put("targetClass", targetClass.getClassName() + " - " + targetClass.getSection());
        result.put("targetAcademicYear", yearCode);
        return result;
    }
}
