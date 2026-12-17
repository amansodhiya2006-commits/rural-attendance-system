package com.rural.attendance.service;

import com.rural.attendance.dto.AssignTeacherRequest;
import com.rural.attendance.dto.ClassDto;
import com.rural.attendance.dto.CreateClassRequest;
import com.rural.attendance.dto.UserProfileDto;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.School;
import com.rural.attendance.entity.TeacherClassAssignment;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ConflictException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.SchoolRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import com.rural.attendance.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class ClassService {

    private final ClassRepository classRepository;
    private final SchoolRepository schoolRepository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;

    public ClassService(ClassRepository classRepository,
                        SchoolRepository schoolRepository,
                        StudentRepository studentRepository,
                        UserRepository userRepository,
                        TeacherClassAssignmentRepository assignmentRepository) {
        this.classRepository = classRepository;
        this.schoolRepository = schoolRepository;
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.assignmentRepository = assignmentRepository;
    }

    @Transactional(readOnly = true)
    public List<ClassDto> getAllClasses(Boolean activeOnly) {
        List<ClassEntity> classes = (activeOnly != null && activeOnly) 
                ? classRepository.findByActive(true) 
                : classRepository.findAll();

        return classes.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ClassDto> getClassesForTeacher(Long teacherId) {
        List<ClassEntity> classes = classRepository.findClassesAssignedToTeacher(teacherId);
        return classes.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ClassDto getClassById(Long id, User currentUser) {
        if (currentUser != null && !"ROLE_ADMIN".equals(currentUser.getRole())) {
            if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), id)) {
                throw new AccessDeniedException("You are not assigned to access this class");
            }
        }
        ClassEntity entity = classRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + id));
        return toDto(entity);
    }

    @Transactional
    public ClassDto createClass(CreateClassRequest request) {
        School school = schoolRepository.findById(request.getSchoolId())
                .orElseThrow(() -> new ResourceNotFoundException("School not found with id: " + request.getSchoolId()));

        String normalizedClassName = normalizeClassName1To12(request.getClassName());
        String normalizedSection = normalizeSectionAToD(request.getSection());

        Optional<ClassEntity> existing = classRepository.findBySchoolIdAndClassNameAndSectionAndAcademicYear(
                school.getId(), normalizedClassName, normalizedSection, request.getAcademicYear().trim()
        );

        if (existing.isPresent()) {
            throw new ConflictException("A class with the same name, section, and academic year already exists in this school");
        }

        ClassEntity newClass = new ClassEntity();
        newClass.setSchool(school);
        newClass.setClassName(normalizedClassName);
        newClass.setSection(normalizedSection);
        newClass.setAcademicYear(request.getAcademicYear().trim());
        newClass.setActive(true);

        return toDto(classRepository.save(newClass));
    }

    @Transactional
    public ClassDto updateClass(Long id, CreateClassRequest request) {
        ClassEntity entity = classRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + id));

        entity.setClassName(normalizeClassName1To12(request.getClassName()));
        entity.setSection(normalizeSectionAToD(request.getSection()));
        entity.setAcademicYear(request.getAcademicYear().trim());

        return toDto(classRepository.save(entity));
    }

    private String normalizeClassName1To12(String raw) {
        String trimmed = raw != null ? raw.trim() : "";
        if (!trimmed.matches("^Class\\s+([1-9]|1[0-2])$")) {
            throw new BadRequestException("Class must be between Class 1 and Class 12");
        }
        return "Class " + trimmed.replaceAll("\\D+", "");
    }

    private String normalizeSectionAToD(String raw) {
        String trimmed = raw != null ? raw.trim().toUpperCase() : "";
        if (!trimmed.matches("^[A-D]$")) {
            throw new BadRequestException("Section must be A, B, C, or D");
        }
        return trimmed;
    }

    @Transactional
    public ClassDto toggleClassActive(Long id) {
        ClassEntity entity = classRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + id));
        entity.setActive(!Boolean.TRUE.equals(entity.getActive()));
        return toDto(classRepository.save(entity));
    }

    @Transactional
    public void assignTeacher(AssignTeacherRequest request) {
        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));

        User teacher = userRepository.findById(request.getTeacherId())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher not found with id: " + request.getTeacherId()));

        if (!"ROLE_TEACHER".equals(teacher.getRole()) && !"ROLE_ADMIN".equals(teacher.getRole())) {
            throw new BadRequestException("User is not eligible to be assigned as a teacher");
        }

        String academicYear = request.getAcademicYear() != null ? request.getAcademicYear() : classEntity.getAcademicYear();

        Optional<TeacherClassAssignment> existing = assignmentRepository.findByTeacherIdAndSchoolClassIdAndAcademicYear(
                teacher.getId(), classEntity.getId(), academicYear
        );

        if (existing.isEmpty()) {
            TeacherClassAssignment assignment = new TeacherClassAssignment(teacher, classEntity, academicYear);
            assignmentRepository.save(assignment);
        }
    }

    @Transactional
    public void removeTeacherAssignment(Long classId, Long teacherId) {
        List<TeacherClassAssignment> assignments = assignmentRepository.findBySchoolClassId(classId);
        assignments.stream()
                .filter(a -> a.getTeacher().getId().equals(teacherId))
                .forEach(assignmentRepository::delete);
    }

    public ClassDto toDto(ClassEntity entity) {
        ClassDto dto = new ClassDto();
        dto.setId(entity.getId());
        dto.setSchoolId(entity.getSchool().getId());
        dto.setSchoolName(entity.getSchool().getSchoolName());
        dto.setClassName(entity.getClassName());
        dto.setSection(entity.getSection());
        dto.setAcademicYear(entity.getAcademicYear());
        dto.setActive(entity.getActive());

        long count = studentRepository.countBySchoolClassIdAndActive(entity.getId(), true);
        dto.setStudentCount(count);

        List<TeacherClassAssignment> assignments = assignmentRepository.findBySchoolClassId(entity.getId());
        List<UserProfileDto> teachers = assignments.stream().map(a -> {
            User t = a.getTeacher();
            return new UserProfileDto(t.getId(), t.getName(), t.getUsername(), t.getEmail(), t.getRole(), t.getPhoneNumber(), t.getActive());
        }).collect(Collectors.toList());
        dto.setAssignedTeachers(teachers);

        return dto;
    }
}
