package com.rural.attendance.config;

import com.rural.attendance.entity.*;
import com.rural.attendance.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final SchoolRepository schoolRepository;
    private final UserRepository userRepository;
    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(SchoolRepository schoolRepository,
                           UserRepository userRepository,
                           ClassRepository classRepository,
                           StudentRepository studentRepository,
                           TeacherClassAssignmentRepository assignmentRepository,
                           AttendanceSessionRepository sessionRepository,
                           AttendanceRecordRepository recordRepository,
                           PasswordEncoder passwordEncoder) {
        this.schoolRepository = schoolRepository;
        this.userRepository = userRepository;
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.assignmentRepository = assignmentRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.existsByUsername("admin")) {
            log.info("Demo seed data already present. Skipping initialization.");
            return;
        }

        log.info("Initializing demo seed data for Rural Attendance Management System...");

        // 1. Create School
        School school = new School();
        school.setSchoolName("Government Adarsh Rural School");
        school.setSchoolCode("GARS-101");
        school.setAddress("Village Bilkisganj, Block Sehore");
        school.setDistrict("Sehore");
        school.setState("Madhya Pradesh");
        school.setContactNumber("+91 98765 43210");
        school.setActive(true);
        school = schoolRepository.save(school);

        // 2. Create Users
        User admin = new User();
        admin.setName("Principal R. K. Verma");
        admin.setUsername("admin");
        admin.setEmail("admin@ruraledu.in");
        admin.setPasswordHash(passwordEncoder.encode("admin123"));
        admin.setRole("ROLE_ADMIN");
        admin.setPhoneNumber("+91 94250 11223");
        admin.setActive(true);
        admin = userRepository.save(admin);

        User teacher1 = new User();
        teacher1.setName("Sunita Sharma");
        teacher1.setUsername("teacher1");
        teacher1.setEmail("sunita@ruraledu.in");
        teacher1.setPasswordHash(passwordEncoder.encode("teacher123"));
        teacher1.setRole("ROLE_TEACHER");
        teacher1.setPhoneNumber("+91 98260 22334");
        teacher1.setActive(true);
        teacher1 = userRepository.save(teacher1);

        User teacher2 = new User();
        teacher2.setName("Rajesh Patel");
        teacher2.setUsername("teacher2");
        teacher2.setEmail("rajesh@ruraledu.in");
        teacher2.setPasswordHash(passwordEncoder.encode("teacher123"));
        teacher2.setRole("ROLE_TEACHER");
        teacher2.setPhoneNumber("+91 97550 33445");
        teacher2.setActive(true);
        teacher2 = userRepository.save(teacher2);

        // 3. Create Classes
        ClassEntity class5A = new ClassEntity();
        class5A.setSchool(school);
        class5A.setClassName("Class 5");
        class5A.setSection("A");
        class5A.setAcademicYear("2026-2027");
        class5A.setActive(true);
        class5A = classRepository.save(class5A);

        ClassEntity class6A = new ClassEntity();
        class6A.setSchool(school);
        class6A.setClassName("Class 6");
        class6A.setSection("A");
        class6A.setAcademicYear("2026-2027");
        class6A.setActive(true);
        class6A = classRepository.save(class6A);

        ClassEntity class7A = new ClassEntity();
        class7A.setSchool(school);
        class7A.setClassName("Class 7");
        class7A.setSection("A");
        class7A.setAcademicYear("2026-2027");
        class7A.setActive(true);
        class7A = classRepository.save(class7A);

        // 4. Assign Teachers to Classes
        assignmentRepository.save(new TeacherClassAssignment(teacher1, class5A, "2026-2027"));
        assignmentRepository.save(new TeacherClassAssignment(teacher2, class6A, "2026-2027"));
        assignmentRepository.save(new TeacherClassAssignment(teacher1, class7A, "2026-2027"));

        // 5. Seed Students for Class 5A
        String[][] students5A = {
            {"ADM-2026-501", "Aarav Sharma", "Male", "01", "STU-QR-501-AARAV", "Mukesh Sharma", "+91 98111 00001"},
            {"ADM-2026-502", "Diya Patel", "Female", "02", "STU-QR-502-DIYA", "Ramesh Patel", "+91 98111 00002"},
            {"ADM-2026-503", "Ananya Verma", "Female", "03", "STU-QR-503-ANANYA", "Suresh Verma", "+91 98111 00003"},
            {"ADM-2026-504", "Kabir Yadav", "Male", "04", "STU-QR-504-KABIR", "Dinesh Yadav", "+91 98111 00004"},
            {"ADM-2026-505", "Ishaan Mehra", "Male", "05", "STU-QR-505-ISHAAN", "Vikram Mehra", "+91 98111 00005"},
            {"ADM-2026-506", "Pooja Kushwaha", "Female", "06", "STU-QR-506-POOJA", "Harish Kushwaha", "+91 98111 00006"},
            {"ADM-2026-507", "Rohan Lodhi", "Male", "07", "STU-QR-507-ROHAN", "Ramdayal Lodhi", "+91 98111 00007"},
            {"ADM-2026-508", "Meera Sen", "Female", "08", "STU-QR-508-MEERA", "Kamal Sen", "+91 98111 00008"}
        };

        for (String[] data : students5A) {
            Student s = new Student();
            s.setAdmissionNumber(data[0]);
            s.setFullName(data[1]);
            s.setGender(data[2]);
            s.setDateOfBirth(LocalDate.of(2015, 5, 10));
            s.setRollNumber(data[3]);
            s.setSchoolClass(class5A);
            s.setQrCodeUuid(data[4]);
            s.setGuardianName(data[5]);
            s.setGuardianPhone(data[6]);
            s.setActive(true);
            studentRepository.save(s);
        }

        // Seed Students for Class 6A
        String[][] students6A = {
            {"ADM-2026-601", "Tanmay Joshi", "Male", "01", "STU-QR-601-TANMAY", "Pawan Joshi", "+91 98111 00009"},
            {"ADM-2026-602", "Priya Malviya", "Female", "02", "STU-QR-602-PRIYA", "Ashok Malviya", "+91 98111 00010"},
            {"ADM-2026-603", "Rahul Chouhan", "Male", "03", "STU-QR-603-RAHUL", "Mohan Chouhan", "+91 98111 00011"},
            {"ADM-2026-604", "Sneha Ahirwar", "Female", "04", "STU-QR-604-SNEHA", "Babulal Ahirwar", "+91 98111 00012"}
        };

        for (String[] data : students6A) {
            Student s = new Student();
            s.setAdmissionNumber(data[0]);
            s.setFullName(data[1]);
            s.setGender(data[2]);
            s.setDateOfBirth(LocalDate.of(2014, 8, 15));
            s.setRollNumber(data[3]);
            s.setSchoolClass(class6A);
            s.setQrCodeUuid(data[4]);
            s.setGuardianName(data[5]);
            s.setGuardianPhone(data[6]);
            s.setActive(true);
            studentRepository.save(s);
        }

        // 6. Seed Sample Attendance Session and Records for Demonstration
        LocalDate today = LocalDate.now();
        AttendanceSession session = new AttendanceSession();
        session.setSchoolClass(class5A);
        session.setAttendanceDate(today);
        session.setPeriod("DAILY");
        session.setSessionName("Class 5 - A Morning Attendance");
        session.setStatus("SUBMITTED");
        session.setCreatedBy(teacher1);
        session.setClientSessionId("SEED-SESSION-001");
        session.setSubmissionTimestamp(LocalDateTime.now().minusHours(2));
        session = sessionRepository.save(session);

        List<Student> seededStudents5A = studentRepository.findBySchoolClassId(class5A.getId());
        for (int i = 0; i < seededStudents5A.size(); i++) {
            Student st = seededStudents5A.get(i);
            AttendanceRecord r = new AttendanceRecord();
            r.setSession(session);
            r.setStudent(st);
            // Present for most, absent for index 3, leave for index 7
            if (i == 3) {
                r.setStatus("ABSENT");
                r.setRemarks("Fever reported by guardian");
            } else if (i == 7) {
                r.setStatus("LEAVE");
                r.setRemarks("Family function leave approved");
            } else {
                r.setStatus("PRESENT");
                r.setRemarks(i % 2 == 0 ? "Scanned via QR" : "Verified manually");
            }
            r.setMarkingMethod(i % 2 == 0 ? "QR_SCAN" : "MANUAL");
            r.setRecordedBy(teacher1);
            r.setClientOperationId("SEED-REC-00" + (i + 1));
            r.setSyncStatus("SYNCED");
            recordRepository.save(r);
        }

        log.info("Database initialized successfully with Administrator (admin/admin123), Teachers (teacher1/teacher123, teacher2/teacher123), classes, and student badges.");
    }
}
