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
import com.rural.attendance.entity.AttendanceRecord;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.Student;
import com.rural.attendance.entity.StudentEnrollment;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ConflictException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.AttendanceAuditLogRepository;
import com.rural.attendance.repository.AttendanceCorrectionRequestRepository;
import com.rural.attendance.repository.AttendanceRecordRepository;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.GuardianNoticeRepository;
import com.rural.attendance.repository.LeaveApplicationRepository;
import com.rural.attendance.repository.StudentEnrollmentRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import com.rural.attendance.repository.UserRepository;
import com.rural.attendance.security.AadhaarCryptoUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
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
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceCorrectionRequestRepository correctionRequestRepository;
    private final UserRepository userRepository;

    @Value("${app.jwt.secret:rural-aadhaar-secret}")
    private String aadhaarSecret;

    public StudentService(StudentRepository studentRepository,
                          ClassRepository classRepository,
                          TeacherClassAssignmentRepository assignmentRepository,
                          AttendanceAuditLogRepository auditLogRepository,
                          AttendanceRecordRepository recordRepository,
                          LeaveApplicationRepository leaveApplicationRepository,
                          GuardianNoticeRepository guardianNoticeRepository,
                          StudentEnrollmentRepository enrollmentRepository,
                          AttendanceCorrectionRequestRepository correctionRequestRepository,
                          UserRepository userRepository) {
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditLogRepository = auditLogRepository;
        this.recordRepository = recordRepository;
        this.leaveApplicationRepository = leaveApplicationRepository;
        this.guardianNoticeRepository = guardianNoticeRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.correctionRequestRepository = correctionRequestRepository;
        this.userRepository = userRepository;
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
            int halfDays = (int) recs.stream().filter(r -> "HALF_DAY".equalsIgnoreCase(r.getStatus())).count();
            double effectivePresent = present + (0.5 * halfDays);
            dto.setTotalSessions(total);
            dto.setPresentDays(present);
            if (total > 0) {
                double pct = Math.round((effectivePresent / total) * 1000.0) / 10.0;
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

    @Transactional(readOnly = true)
    public String generateNextUniqueStudentCode() {
        return generateNextStudentCode();
    }

    @Transactional(readOnly = true)
    public String generateNextRollNumber(Long classId) {
        if (classId == null) {
            return "1";
        }
        int maxRoll = 0;
        for (Student s : studentRepository.findBySchoolClassId(classId)) {
            String rn = s.getRollNumber();
            if (rn != null && rn.trim().matches("^\\d+$")) {
                try {
                    int val = Integer.parseInt(rn.trim());
                    if (val > maxRoll) maxRoll = val;
                } catch (NumberFormatException ignored) {}
            }
        }
        int nextRoll = maxRoll + 1;
        String candidate = String.valueOf(nextRoll);
        while (studentRepository.existsBySchoolClassIdAndRollNumber(classId, candidate)) {
            nextRoll++;
            candidate = String.valueOf(nextRoll);
        }
        return candidate;
    }

    private void validateDobForClass(LocalDate dob, String className) {
        if (dob == null) return;
        LocalDate today = LocalDate.now();
        if (dob.isAfter(today)) {
            throw new BadRequestException("Date of birth cannot be a future date.");
        }
        int age = Period.between(dob, today).getYears();
        int classLevel = 1;
        if (className != null && className.matches(".*\\d+.*")) {
            try {
                classLevel = Integer.parseInt(className.replaceAll("\\D+", ""));
            } catch (NumberFormatException ignored) {}
        }
        int minAge = Math.max(3, classLevel + 2);
        int maxAge = classLevel + 13;
        if (age < minAge || age > maxAge) {
            throw new BadRequestException(
                    "Student age (" + age + " yrs) does not match reasonable age range (" + minAge + "-" + maxAge + " yrs) for " + className + "."
            );
        }
    }

    private void validateUniqueStudentPhone(String phone, String fieldLabel, Long excludeStudentId) {
        if (phone == null || phone.isBlank()) return;
        String normalized = phone.trim();
        boolean existsInStudents = (excludeStudentId == null)
                ? studentRepository.existsByGuardianPhone(normalized)
                : studentRepository.existsByGuardianPhoneAndIdNot(normalized, excludeStudentId);
        if (existsInStudents || userRepository.findByNormalizedPhoneNumber(normalized).isPresent()) {
            throw new ConflictException(fieldLabel + " already exists (+91 " + normalized + "). Phone numbers must be unique.");
        }
    }

    @Transactional
    public StudentDto createStudent(CreateStudentRequest request, User currentUser) {
        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
        verifyClassAccess(currentUser, classEntity.getId());

        String scholarNo = (request.getAdmissionNumber() != null && !request.getAdmissionNumber().isBlank())
                ? request.getAdmissionNumber().trim()
                : generateNextScholarNumber();
        validateScholarNumberNoDate(scholarNo);
        if (studentRepository.existsByAdmissionNumber(scholarNo)) {
            throw new ConflictException("Scholar / Admission number already exists: " + scholarNo);
        }

        validateDobForClass(request.getDateOfBirth(), classEntity.getClassName());

        String guardianPhone = request.getGuardianPhone() != null ? request.getGuardianPhone().trim() : "";
        String emergencyPhone = request.getEmergencyContact() != null ? request.getEmergencyContact().trim() : "";
        validateUniqueStudentPhone(guardianPhone, "Parent mobile number", null);
        if (!emergencyPhone.isEmpty() && emergencyPhone.equals(guardianPhone)) {
            throw new BadRequestException("Emergency contact number must be different from parent mobile number.");
        }

        String rollNo = (request.getRollNumber() != null && !request.getRollNumber().trim().isEmpty())
                ? request.getRollNumber().trim()
                : generateNextRollNumber(classEntity.getId());
        if (studentRepository.existsBySchoolClassIdAndRollNumber(classEntity.getId(), rollNo)) {
            throw new ConflictException("Roll number " + rollNo + " already exists in " + classEntity.getClassName() + " - Section " + classEntity.getSection());
        }

        String studentCode = (request.getStudentCode() != null && !request.getStudentCode().isBlank())
                ? request.getStudentCode().trim().toUpperCase()
                : generateNextStudentCode();
        if (studentRepository.existsByStudentCode(studentCode)) {
            throw new ConflictException("Student ID already exists: " + studentCode);
        }

        Student student = new Student();
        student.setStudentCode(studentCode);
        student.setAdmissionNumber(scholarNo);
        student.setFullName(request.getFullName().trim());
        student.setFatherName(request.getFatherName() != null && !request.getFatherName().isBlank() ? request.getFatherName().trim() : request.getGuardianName());
        student.setMotherName(request.getMotherName() != null ? request.getMotherName().trim() : null);
        student.setGender(request.getGender());
        student.setDateOfBirth(request.getDateOfBirth());
        student.setPhotoData(request.getPhotoData());

        String aadhaarDigits = AadhaarCryptoUtil.normalizeAndValidate(request.getAadhaarNumber());
        if (aadhaarDigits != null) {
            String aadhaarHash = AadhaarCryptoUtil.hash(aadhaarDigits, aadhaarSecret);
            if (studentRepository.existsByAadhaarHash(aadhaarHash)) {
                throw new ConflictException("This Aadhaar number is already registered with another student.");
            }
            student.setAadhaarHash(aadhaarHash);
            student.setAadhaarMasked(AadhaarCryptoUtil.mask(aadhaarDigits));
            student.setAadhaarEncrypted(AadhaarCryptoUtil.encrypt(aadhaarDigits, aadhaarSecret));
        }

        student.setRollNumber(rollNo);
        student.setSchoolClass(classEntity);
        student.setAdmissionDate(request.getAdmissionDate() != null ? request.getAdmissionDate() : java.time.LocalDate.now());
        String yearCode = (request.getAcademicYear() != null && !request.getAcademicYear().isBlank())
                ? request.getAcademicYear().trim()
                : classEntity.getAcademicYear();
        student.setAcademicYear(yearCode);
        student.setPreviousSchool(request.getPreviousSchool() != null ? request.getPreviousSchool().trim() : null);
        student.setGuardianName(request.getGuardianName() != null && !request.getGuardianName().isBlank() ? request.getGuardianName().trim() : student.getFatherName());
        student.setGuardianPhone(guardianPhone.isEmpty() ? null : guardianPhone);
        student.setEmergencyContact(emergencyPhone.isEmpty() ? null : emergencyPhone);
        student.setGuardianEmail(request.getGuardianEmail() != null && !request.getGuardianEmail().isBlank() ? request.getGuardianEmail().trim() : null);
        student.setVillageName(request.getVillageName() != null ? request.getVillageName().trim() : null);
        student.setCompleteAddress(request.getCompleteAddress() != null ? request.getCompleteAddress().trim() : null);
        String statusVal = (request.getStudentStatus() != null && !request.getStudentStatus().isBlank())
                ? request.getStudentStatus().trim().toUpperCase()
                : "ACTIVE";
        student.setStudentStatus(statusVal);
        student.setActive("ACTIVE".equals(statusVal));

        // Generate non-sensitive, opaque QR identifier
        String qrUuid = "STU-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        student.setQrCodeUuid(qrUuid);

        Student saved = studentRepository.save(student);
        syncStudentEnrollment(saved);
        return toDto(saved);
    }

    private String generateNextStudentCode() {
        int maxSeq = 0;
        for (Student s : studentRepository.findAll()) {
            String sc = s.getStudentCode();
            if (sc != null && sc.toUpperCase().startsWith("STU-")) {
                try {
                    int n = Integer.parseInt(sc.substring(4).replaceAll("\\D", ""));
                    if (n > maxSeq) maxSeq = n;
                } catch (NumberFormatException ignored) {}
            }
        }
        int next = maxSeq + 1;
        String candidate = String.format("STU-%04d", next);
        while (studentRepository.existsByStudentCode(candidate)) {
            next++;
            candidate = String.format("STU-%04d", next);
        }
        return candidate;
    }

    private void syncStudentEnrollment(Student student) {
        String year = student.getAcademicYear() != null ? student.getAcademicYear() : student.getSchoolClass().getAcademicYear();
        StudentEnrollment enr = enrollmentRepository.findByStudentIdAndAcademicYear(student.getId(), year)
                .orElseGet(StudentEnrollment::new);
        enr.setStudent(student);
        enr.setSchoolClass(student.getSchoolClass());
        enr.setAcademicYear(year);
        enr.setRollNumber(student.getRollNumber());
        enr.setStatus(student.getStudentStatus() != null ? student.getStudentStatus() : "ACTIVE");
        enrollmentRepository.save(enr);
    }

    @Transactional
    public StudentDto updateStudent(Long id, CreateStudentRequest request, User currentUser) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());

        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
        verifyClassAccess(currentUser, classEntity.getId());

        String scholarNo = request.getAdmissionNumber() != null ? request.getAdmissionNumber().trim() : "";
        validateScholarNumberNoDate(scholarNo);
        if (!student.getAdmissionNumber().equalsIgnoreCase(scholarNo)) {
            if (studentRepository.existsByAdmissionNumber(scholarNo)) {
                throw new ConflictException("Scholar / Admission number already in use by another student");
            }
            student.setAdmissionNumber(scholarNo);
        }

        String rollNo = request.getRollNumber() != null ? request.getRollNumber().trim() : "";
        if (!rollNo.isEmpty() && studentRepository.existsBySchoolClassIdAndRollNumberAndIdNot(classEntity.getId(), rollNo, student.getId())) {
            throw new ConflictException("Roll number " + rollNo + " already exists in " + classEntity.getClassName() + " - Section " + classEntity.getSection());
        }

        validateDobForClass(request.getDateOfBirth(), classEntity.getClassName());

        String guardianPhone = request.getGuardianPhone() != null ? request.getGuardianPhone().trim() : "";
        String emergencyPhone = request.getEmergencyContact() != null ? request.getEmergencyContact().trim() : "";
        if (!guardianPhone.isEmpty() && !guardianPhone.equals(student.getGuardianPhone())) {
            validateUniqueStudentPhone(guardianPhone, "Parent mobile number", student.getId());
        }
        if (!emergencyPhone.isEmpty() && emergencyPhone.equals(guardianPhone)) {
            throw new BadRequestException("Emergency contact number must be different from parent mobile number.");
        }

        String aadhaarDigits = AadhaarCryptoUtil.normalizeAndValidate(request.getAadhaarNumber());
        if (aadhaarDigits != null) {
            String aadhaarHash = AadhaarCryptoUtil.hash(aadhaarDigits, aadhaarSecret);
            if (studentRepository.existsByAadhaarHashAndIdNot(aadhaarHash, student.getId())) {
                throw new ConflictException("This Aadhaar number is already registered with another student.");
            }
            student.setAadhaarHash(aadhaarHash);
            student.setAadhaarMasked(AadhaarCryptoUtil.mask(aadhaarDigits));
            student.setAadhaarEncrypted(AadhaarCryptoUtil.encrypt(aadhaarDigits, aadhaarSecret));
        }

        student.setFullName(request.getFullName().trim());
        if (request.getFatherName() != null) student.setFatherName(request.getFatherName().trim());
        if (request.getMotherName() != null) student.setMotherName(request.getMotherName().trim());
        student.setGender(request.getGender());
        student.setDateOfBirth(request.getDateOfBirth());
        if (request.getPhotoData() != null) student.setPhotoData(request.getPhotoData());
        student.setRollNumber(rollNo.isEmpty() ? null : rollNo);
        student.setSchoolClass(classEntity);
        if (request.getAdmissionDate() != null) student.setAdmissionDate(request.getAdmissionDate());
        if (request.getAcademicYear() != null && !request.getAcademicYear().isBlank()) {
            student.setAcademicYear(request.getAcademicYear().trim());
        }
        if (request.getPreviousSchool() != null) student.setPreviousSchool(request.getPreviousSchool().trim());
        student.setGuardianName(request.getGuardianName() != null && !request.getGuardianName().isBlank() ? request.getGuardianName().trim() : student.getFatherName());
        student.setGuardianPhone(request.getGuardianPhone() != null && !request.getGuardianPhone().isBlank() ? request.getGuardianPhone().trim() : null);
        student.setEmergencyContact(request.getEmergencyContact() != null && !request.getEmergencyContact().isBlank() ? request.getEmergencyContact().trim() : null);
        student.setGuardianEmail(request.getGuardianEmail() != null && !request.getGuardianEmail().isBlank() ? request.getGuardianEmail().trim() : null);
        if (request.getVillageName() != null) student.setVillageName(request.getVillageName().trim());
        if (request.getCompleteAddress() != null) student.setCompleteAddress(request.getCompleteAddress().trim());
        if (request.getStudentStatus() != null && !request.getStudentStatus().isBlank()) {
            String statusVal = request.getStudentStatus().trim().toUpperCase();
            student.setStudentStatus(statusVal);
            student.setActive("ACTIVE".equals(statusVal));
        }

        Student saved = studentRepository.save(student);
        syncStudentEnrollment(saved);
        return toDto(saved);
    }

    @Transactional
    public StudentDto toggleStudentActive(Long id, User currentUser) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());
        boolean nextActive = !Boolean.TRUE.equals(student.getActive());
        student.setActive(nextActive);
        student.setStudentStatus(nextActive ? "ACTIVE" : "INACTIVE");
        Student saved = studentRepository.save(student);
        syncStudentEnrollment(saved);
        return toDto(saved);
    }

    @Transactional
    public void deleteStudentPermanently(Long id, User currentUser) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());
        if (Boolean.TRUE.equals(student.getActive())) {
            throw new BadRequestException("Please deactivate the student before permanently removing their records.");
        }
        correctionRequestRepository.deleteByStudentId(id);
        auditLogRepository.deleteByStudentId(id);
        recordRepository.deleteByStudentId(id);
        leaveApplicationRepository.deleteByStudentId(id);
        guardianNoticeRepository.deleteByStudentId(id);
        enrollmentRepository.deleteByStudentId(id);
        studentRepository.delete(student);
    }

    @Transactional
    public StudentDto regenerateQrCode(Long id, User currentUser) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + id));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());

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
                if (!guardianPhone.isEmpty() && !guardianPhone.matches("^[6-9]\\d{9}$")) {
                    throw new BadRequestException("Guardian phone must be exactly 10 digits starting with 6, 7, 8, or 9: '" + guardianPhone + "'");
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

                if (!rollNo.isEmpty() && studentRepository.existsBySchoolClassIdAndRollNumber(targetClass.getId(), rollNo)) {
                    throw new ConflictException("Duplicate roll number " + rollNo + " in " + targetClass.getClassName() + " - " + targetClass.getSection());
                }

                Student student = new Student();
                student.setStudentCode(generateNextStudentCode());
                student.setAdmissionNumber(scholarNo);
                student.setAcademicYear(targetClass.getAcademicYear());
                student.setStudentStatus("ACTIVE");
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
        dto.setStudentCode(s.getStudentCode());
        dto.setAdmissionNumber(s.getAdmissionNumber());
        dto.setFullName(s.getFullName());
        dto.setFatherName(s.getFatherName());
        dto.setMotherName(s.getMotherName());
        dto.setGender(s.getGender());
        dto.setDateOfBirth(s.getDateOfBirth());
        dto.setPhotoData(s.getPhotoData());
        dto.setAadhaarMasked(s.getAadhaarMasked());
        dto.setRollNumber(s.getRollNumber());
        dto.setClassId(s.getSchoolClass().getId());
        dto.setClassName(s.getSchoolClass().getClassName());
        dto.setSection(s.getSchoolClass().getSection());
        dto.setAdmissionDate(s.getAdmissionDate());
        dto.setAcademicYear(s.getAcademicYear());
        dto.setPreviousSchool(s.getPreviousSchool());
        dto.setQrCodeUuid(s.getQrCodeUuid());
        dto.setGuardianName(s.getGuardianName());
        dto.setGuardianPhone(s.getGuardianPhone());
        dto.setEmergencyContact(s.getEmergencyContact());
        dto.setGuardianEmail(s.getGuardianEmail());
        dto.setVillageName(s.getVillageName());
        dto.setCompleteAddress(s.getCompleteAddress());
        dto.setStudentStatus(s.getStudentStatus());
        dto.setActive(s.getActive());
        return dto;
    }
}
