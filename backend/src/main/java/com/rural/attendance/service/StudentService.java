package com.rural.attendance.service;

import com.rural.attendance.dto.CreateStudentRequest;
import com.rural.attendance.dto.StudentDto;
import com.rural.attendance.dto.StudentImportRequest;
import com.rural.attendance.dto.StudentImportResultDto;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.Student;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ConflictException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.entity.AttendanceRecord;
import com.rural.attendance.repository.AttendanceAuditLogRepository;
import com.rural.attendance.repository.AttendanceRecordRepository;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.GuardianNoticeRepository;
import com.rural.attendance.repository.LeaveApplicationRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class StudentService {

    private static final Pattern SCHOLAR_SERIES_PATTERN = Pattern.compile("^SCH-(\\d+)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern DATE_OR_YEAR_PATTERN = Pattern.compile(".*((19|20|21)\\d{2}|\\d{6,}).*");

    private final StudentRepository studentRepository;
    private final ClassRepository classRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final AttendanceRecordRepository recordRepository;
    private final LeaveApplicationRepository leaveApplicationRepository;
    private final GuardianNoticeRepository guardianNoticeRepository;

    public StudentService(StudentRepository studentRepository,
                          ClassRepository classRepository,
                          TeacherClassAssignmentRepository assignmentRepository,
                          AttendanceAuditLogRepository auditLogRepository,
                          AttendanceRecordRepository recordRepository,
                          LeaveApplicationRepository leaveApplicationRepository,
                          GuardianNoticeRepository guardianNoticeRepository) {
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditLogRepository = auditLogRepository;
        this.recordRepository = recordRepository;
        this.leaveApplicationRepository = leaveApplicationRepository;
        this.guardianNoticeRepository = guardianNoticeRepository;
    }

    private void verifyClassAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("You are not assigned to access students of this class");
        }
    }

    @Transactional(readOnly = true)
    public List<StudentDto> searchStudents(Long classId, String query, Boolean activeOnly, Double threshold, User currentUser) {
        boolean isRestrictedTeacher = currentUser != null && !"ROLE_ADMIN".equals(currentUser.getRole());
        Set<Long> assignedClassIds = Collections.emptySet();

        if (isRestrictedTeacher) {
            if (classId != null) {
                verifyClassAccess(currentUser, classId);
            } else {
                assignedClassIds = assignmentRepository.findByTeacherId(currentUser.getId())
                        .stream()
                        .map(a -> a.getSchoolClass().getId())
                        .collect(Collectors.toSet());
                if (assignedClassIds.isEmpty()) {
                    return Collections.emptyList();
                }
            }
        }

        List<Student> students = studentRepository.searchStudents(
                classId,
                (query != null && !query.trim().isEmpty()) ? query.trim() : null,
                activeOnly
        );

        if (isRestrictedTeacher && classId == null) {
            final Set<Long> allowedIds = assignedClassIds;
            students = students.stream()
                    .filter(s -> allowedIds.contains(s.getSchoolClass().getId()))
                    .collect(Collectors.toList());
        }

        double cutoff = threshold != null ? threshold : 50.0;
        Map<Long, List<AttendanceRecord>> recordsByStudent = recordRepository.findAll().stream()
                .collect(Collectors.groupingBy(r -> r.getStudent().getId()));

        return students.stream().map(s -> {
            StudentDto dto = toDto(s);
            List<AttendanceRecord> recs = recordsByStudent.getOrDefault(s.getId(), Collections.emptyList());
            int total = recs.size();
            int present = (int) recs.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
            dto.setTotalSessions(total);
            dto.setPresentDays(present);
            if (total > 0) {
                double pct = Math.round(((double) present / total) * 1000.0) / 10.0;
                dto.setAttendancePercentage(pct);
                dto.setBelowThreshold(pct < cutoff);
            } else {
                dto.setAttendancePercentage(null);
                dto.setBelowThreshold(false);
            }
            return dto;
        }).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StudentDto> getStudentsByClass(Long classId, Boolean activeOnly, User currentUser) {
        verifyClassAccess(currentUser, classId);
        List<Student> students = (activeOnly != null && activeOnly)
                ? studentRepository.findBySchoolClassIdAndActive(classId, true)
                : studentRepository.findBySchoolClassId(classId);

        return students.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public StudentDto getStudentById(Long id, User currentUser) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());
        return toDto(student);
    }

    @Transactional(readOnly = true)
    public StudentDto getStudentByQrUuid(String qrCodeUuid, User currentUser) {
        Student student = studentRepository.findByQrCodeUuid(qrCodeUuid.trim())
                .orElseThrow(() -> new ResourceNotFoundException("No student found with QR identifier: " + qrCodeUuid));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());
        return toDto(student);
    }

    private void validateScholarNumberNoDate(String scholarNo) {
        if (scholarNo == null || !scholarNo.matches("^[A-Za-z0-9-]{3,50}$")) {
            throw new BadRequestException("Invalid scholar number '" + scholarNo + "'");
        }
        if (DATE_OR_YEAR_PATTERN.matcher(scholarNo).matches()) {
            throw new BadRequestException(
                    "Scholar number must not contain a year or date value (use series format like SCH-001)"
            );
        }
    }

    @Transactional(readOnly = true)
    public String generateNextScholarNumber() {
        int maxSeq = 0;
        for (Student s : studentRepository.findAll()) {
            String code = s.getAdmissionNumber();
            if (code == null) continue;
            Matcher m = SCHOLAR_SERIES_PATTERN.matcher(code.trim());
            if (m.matches()) {
                try {
                    int val = Integer.parseInt(m.group(1));
                    if (val > maxSeq) maxSeq = val;
                } catch (NumberFormatException ignored) {
                }
            }
        }
        int nextSeq = maxSeq + 1;
        String candidate = String.format("SCH-%03d", nextSeq);
        while (studentRepository.existsByAdmissionNumber(candidate)) {
            nextSeq++;
            candidate = String.format("SCH-%03d", nextSeq);
        }
        return candidate;
    }

    @Transactional
    public StudentDto createStudent(CreateStudentRequest request) {
        String scholarNo = request.getAdmissionNumber() != null ? request.getAdmissionNumber().trim() : "";
        validateScholarNumberNoDate(scholarNo);
        if (studentRepository.existsByAdmissionNumber(scholarNo)) {
            throw new ConflictException("Scholar number already exists: " + scholarNo);
        }

        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));

        Student student = new Student();
        student.setAdmissionNumber(scholarNo);
        student.setFullName(request.getFullName().trim());
        student.setGender(request.getGender());
        student.setDateOfBirth(request.getDateOfBirth());
        student.setRollNumber(request.getRollNumber() != null ? request.getRollNumber().trim() : null);
        student.setSchoolClass(classEntity);
        student.setGuardianName(request.getGuardianName());
        student.setGuardianPhone(request.getGuardianPhone());
        student.setGuardianEmail(request.getGuardianEmail() != null && !request.getGuardianEmail().isBlank() ? request.getGuardianEmail().trim() : null);
        student.setActive(true);

        // Generate non-sensitive, opaque QR identifier
        String qrUuid = "STU-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        student.setQrCodeUuid(qrUuid);

        return toDto(studentRepository.save(student));
    }

    @Transactional
    public StudentDto updateStudent(Long id, CreateStudentRequest request) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));

        String scholarNo = request.getAdmissionNumber() != null ? request.getAdmissionNumber().trim() : "";
        validateScholarNumberNoDate(scholarNo);
        if (!student.getAdmissionNumber().equalsIgnoreCase(scholarNo)) {
            if (studentRepository.existsByAdmissionNumber(scholarNo)) {
                throw new ConflictException("Scholar number already in use by another student");
            }
            student.setAdmissionNumber(scholarNo);
        }

        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));

        student.setFullName(request.getFullName().trim());
        student.setGender(request.getGender());
        student.setDateOfBirth(request.getDateOfBirth());
        student.setRollNumber(request.getRollNumber());
        student.setSchoolClass(classEntity);
        student.setGuardianName(request.getGuardianName());
        student.setGuardianPhone(request.getGuardianPhone());
        student.setGuardianEmail(request.getGuardianEmail() != null && !request.getGuardianEmail().isBlank() ? request.getGuardianEmail().trim() : null);

        return toDto(studentRepository.save(student));
    }

    @Transactional
    public StudentDto toggleStudentActive(Long id) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        // Soft deactivate preserving historical attendance records
        student.setActive(!Boolean.TRUE.equals(student.getActive()));
        return toDto(studentRepository.save(student));
    }

    @Transactional
    public void deleteStudentPermanently(Long id) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        if (Boolean.TRUE.equals(student.getActive())) {
            throw new BadRequestException("Please deactivate the student before permanently removing their records.");
        }
        auditLogRepository.deleteByStudentId(id);
        recordRepository.deleteByStudentId(id);
        leaveApplicationRepository.deleteByStudentId(id);
        guardianNoticeRepository.deleteByStudentId(id);
        studentRepository.delete(student);
    }

    @Transactional
    public StudentDto regenerateQrCode(Long id) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));

        String newQrUuid = "STU-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        student.setQrCodeUuid(newQrUuid);
        return toDto(studentRepository.save(student));
    }

    @Transactional
    public StudentImportResultDto importStudents(StudentImportRequest request) {
        StudentImportResultDto result = new StudentImportResultDto();
        List<StudentImportRequest.StudentCsvRowDto> rows = request.getRows() != null
                ? request.getRows()
                : Collections.emptyList();
        result.setTotalRows(rows.size());

        List<ClassEntity> allClasses = classRepository.findAll();
        int rowIndex = 0;

        for (StudentImportRequest.StudentCsvRowDto row : rows) {
            rowIndex++;
            try {
                String rawScholar = (row.getScholarNumber() != null && !row.getScholarNumber().isBlank())
                        ? row.getScholarNumber()
                        : row.getAdmissionNumber();
                String scholarNo = rawScholar != null ? rawScholar.trim() : "";
                String fullName = row.getFullName() != null ? row.getFullName().trim() : "";
                validateScholarNumberNoDate(scholarNo);
                if (!fullName.matches("^[A-Za-z .'-]{2,120}$")) {
                    throw new BadRequestException("Invalid student name '" + fullName + "' (letters only)");
                }
                if (studentRepository.existsByAdmissionNumber(scholarNo)) {
                    throw new ConflictException("Scholar number already exists: " + scholarNo);
                }

                String rollNo = row.getRollNumber() != null ? row.getRollNumber().trim() : "";
                if (!rollNo.isEmpty() && !rollNo.matches("^[0-9]{1,5}$")) {
                    throw new BadRequestException("Roll number must be numeric digits only: '" + rollNo + "'");
                }

                String guardianPhone = row.getGuardianPhone() != null ? row.getGuardianPhone().trim() : "";
                if (!guardianPhone.isEmpty() && !guardianPhone.matches("^(\\+91[\\-\\s]?)?[6-9]\\d{9}$")) {
                    throw new BadRequestException("Invalid 10-digit Indian guardian phone: '" + guardianPhone + "'");
                }

                ClassEntity targetClass = null;
                if (row.getClassId() != null) {
                    targetClass = allClasses.stream()
                            .filter(c -> c.getId().equals(row.getClassId()))
                            .findFirst()
                            .orElse(null);
                } else if (row.getClassName() != null && !row.getClassName().isBlank()) {
                    String cName = row.getClassName().trim();
                    String sec = row.getSection() != null ? row.getSection().trim() : "";
                    targetClass = allClasses.stream()
                            .filter(c -> c.getClassName().equalsIgnoreCase(cName)
                                    && (sec.isEmpty() || c.getSection().equalsIgnoreCase(sec)))
                            .findFirst()
                            .orElse(null);
                }
                if (targetClass == null && request.getDefaultClassId() != null) {
                    targetClass = allClasses.stream()
                            .filter(c -> c.getId().equals(request.getDefaultClassId()))
                            .findFirst()
                            .orElse(null);
                }
                if (targetClass == null) {
                    throw new BadRequestException("No matching class found for row");
                }

                Student student = new Student();
                student.setAdmissionNumber(scholarNo);
                student.setFullName(fullName);
                String gender = row.getGender() != null ? row.getGender().trim() : "";
                student.setGender(gender.matches("^(Male|Female|Other)$") ? gender : "Male");
                student.setRollNumber(rollNo.isEmpty() ? null : rollNo);
                student.setSchoolClass(targetClass);
                student.setGuardianName(row.getGuardianName() != null && !row.getGuardianName().isBlank() ? row.getGuardianName().trim() : null);
                student.setGuardianPhone(guardianPhone.isEmpty() ? null : guardianPhone);
                student.setGuardianEmail(row.getGuardianEmail() != null && !row.getGuardianEmail().isBlank() ? row.getGuardianEmail().trim() : null);
                student.setActive(true);
                student.setQrCodeUuid("STU-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());

                StudentDto saved = toDto(studentRepository.save(student));
                result.getImportedStudents().add(saved);
                result.setImportedCount(result.getImportedCount() + 1);
            } catch (Exception ex) {
                result.setSkippedCount(result.getSkippedCount() + 1);
                result.getErrors().add("Row " + rowIndex + ": " + ex.getMessage());
            }
        }

        return result;
    }

    public StudentDto toDto(Student s) {
        StudentDto dto = new StudentDto();
        dto.setId(s.getId());
        dto.setAdmissionNumber(s.getAdmissionNumber());
        dto.setFullName(s.getFullName());
        dto.setGender(s.getGender());
        dto.setDateOfBirth(s.getDateOfBirth());
        dto.setRollNumber(s.getRollNumber());
        dto.setClassId(s.getSchoolClass().getId());
        dto.setClassName(s.getSchoolClass().getClassName());
        dto.setSection(s.getSchoolClass().getSection());
        dto.setQrCodeUuid(s.getQrCodeUuid());
        dto.setGuardianName(s.getGuardianName());
        dto.setGuardianPhone(s.getGuardianPhone());
        dto.setGuardianEmail(s.getGuardianEmail());
        dto.setActive(s.getActive());
        return dto;
    }
}
