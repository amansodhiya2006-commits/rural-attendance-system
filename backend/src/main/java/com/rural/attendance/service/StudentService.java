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
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class StudentService {

    private final StudentRepository studentRepository;
    private final ClassRepository classRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;

    public StudentService(StudentRepository studentRepository,
                          ClassRepository classRepository,
                          TeacherClassAssignmentRepository assignmentRepository) {
        this.studentRepository = studentRepository;
        this.classRepository = classRepository;
        this.assignmentRepository = assignmentRepository;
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
    public List<StudentDto> searchStudents(Long classId, String query, Boolean activeOnly, User currentUser) {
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

        return students.stream().map(this::toDto).collect(Collectors.toList());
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

    @Transactional
    public StudentDto createStudent(CreateStudentRequest request) {
        if (studentRepository.existsByAdmissionNumber(request.getAdmissionNumber().trim())) {
            throw new ConflictException("Admission number already exists: " + request.getAdmissionNumber());
        }

        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));

        Student student = new Student();
        student.setAdmissionNumber(request.getAdmissionNumber().trim());
        student.setFullName(request.getFullName().trim());
        student.setGender(request.getGender());
        student.setDateOfBirth(request.getDateOfBirth());
        student.setRollNumber(request.getRollNumber() != null ? request.getRollNumber().trim() : null);
        student.setSchoolClass(classEntity);
        student.setGuardianName(request.getGuardianName());
        student.setGuardianPhone(request.getGuardianPhone());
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

        if (!student.getAdmissionNumber().equalsIgnoreCase(request.getAdmissionNumber().trim())) {
            if (studentRepository.existsByAdmissionNumber(request.getAdmissionNumber().trim())) {
                throw new ConflictException("Admission number already in use by another student");
            }
            student.setAdmissionNumber(request.getAdmissionNumber().trim());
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
                String admNo = row.getAdmissionNumber() != null ? row.getAdmissionNumber().trim() : "";
                String fullName = row.getFullName() != null ? row.getFullName().trim() : "";
                if (!admNo.matches("^[A-Za-z0-9-]{3,50}$")) {
                    throw new BadRequestException("Invalid admission number '" + admNo + "'");
                }
                if (!fullName.matches("^[A-Za-z .'-]{2,120}$")) {
                    throw new BadRequestException("Invalid student name '" + fullName + "' (letters only)");
                }
                if (studentRepository.existsByAdmissionNumber(admNo)) {
                    throw new ConflictException("Admission number already exists: " + admNo);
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
                student.setAdmissionNumber(admNo);
                student.setFullName(fullName);
                String gender = row.getGender() != null ? row.getGender().trim() : "";
                student.setGender(gender.matches("^(Male|Female|Other)$") ? gender : "Male");
                student.setRollNumber(rollNo.isEmpty() ? null : rollNo);
                student.setSchoolClass(targetClass);
                student.setGuardianName(row.getGuardianName() != null && !row.getGuardianName().isBlank() ? row.getGuardianName().trim() : null);
                student.setGuardianPhone(guardianPhone.isEmpty() ? null : guardianPhone);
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
        dto.setActive(s.getActive());
        return dto;
    }
}
