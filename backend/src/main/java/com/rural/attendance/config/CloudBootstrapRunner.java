package com.rural.attendance.config;

import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.School;
import com.rural.attendance.entity.User;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.SchoolRepository;
import com.rural.attendance.repository.UserRepository;
import com.rural.attendance.security.PasswordPolicyValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Safely initializes a fresh production database (empty School / Classes / First Principal)
 * from environment variables without hardcoding any credentials in source code.
 */
@Component
@Order(20)
public class CloudBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CloudBootstrapRunner.class);

    private final SchoolRepository schoolRepository;
    private final ClassRepository classRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.bootstrap.school-name:Government Adarsh Rural School}")
    private String schoolName;

    @Value("${app.bootstrap.school-code:GARS-101}")
    private String schoolCode;

    @Value("${app.bootstrap.academic-year:2026-2027}")
    private String academicYear;

    @Value("${app.bootstrap.admin-name:School Principal}")
    private String adminName;

    @Value("${app.bootstrap.admin-username:principal}")
    private String adminUsername;

    @Value("${app.bootstrap.admin-email:principal@ruraledu.in}")
    private String adminEmail;

    @Value("${app.bootstrap.admin-phone:}")
    private String adminPhone;

    @Value("${app.bootstrap.admin-password:}")
    private String adminPassword;

    public CloudBootstrapRunner(SchoolRepository schoolRepository,
                                ClassRepository classRepository,
                                UserRepository userRepository,
                                PasswordEncoder passwordEncoder) {
        this.schoolRepository = schoolRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        School school = ensureDefaultSchool();
        ensureDefaultClasses(school);
        ensureInitialAdmin();
    }

    private School ensureDefaultSchool() {
        if (schoolRepository.count() > 0) {
            return schoolRepository.findAll().get(0);
        }
        School school = new School();
        school.setSchoolName(schoolName);
        school.setSchoolCode(schoolCode);
        school.setActiveAcademicYear(academicYear);
        school.setWeeklyOffDays("SUNDAY");
        school.setActive(true);
        School saved = schoolRepository.save(school);
        log.info("Initialized default school '{}' ({}) for fresh database.", saved.getSchoolName(), saved.getSchoolCode());
        return saved;
    }

    private void ensureDefaultClasses(School school) {
        if (classRepository.count() > 0) {
            return;
        }
        String[] sections = {"A", "B", "C"};
        for (int grade = 1; grade <= 12; grade++) {
            for (String sec : sections) {
                ClassEntity cls = new ClassEntity();
                cls.setSchool(school);
                cls.setClassName("Class " + grade);
                cls.setSection(sec);
                cls.setAcademicYear(academicYear);
                cls.setActive(true);
                classRepository.save(cls);
            }
        }
        log.info("Initialized Class 1 to Class 12 (Sections A, B, C) for academic year {}.", academicYear);
    }

    private void ensureInitialAdmin() {
        boolean hasAdmin = !userRepository.findByRole("ROLE_ADMIN").isEmpty();
        if (hasAdmin) {
            return;
        }
        if (adminPassword == null || adminPassword.isBlank()) {
            log.warn("No ROLE_ADMIN account exists yet and BOOTSTRAP_ADMIN_PASSWORD is not set. Set BOOTSTRAP_ADMIN_PASSWORD or run scripts/create-first-admin.ps1 to create the initial Principal account.");
            return;
        }

        PasswordPolicyValidator.validate(adminPassword);

        User admin = new User();
        admin.setName(adminName.trim());
        admin.setUsername(adminUsername.trim());
        admin.setEmail(adminEmail.trim().toLowerCase());
        admin.setTeacherCode("ADM-001");
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setRole("ROLE_ADMIN");
        admin.setActive(true);

        if (adminPhone != null && !adminPhone.isBlank()) {
            String digits = adminPhone.replaceAll("\\D", "");
            if (digits.length() == 12 && digits.startsWith("91")) {
                digits = digits.substring(2);
            }
            if (digits.matches("^[6-9]\\d{9}$")) {
                admin.setPhoneNumber(digits);
            }
        }

        userRepository.save(admin);
        log.info("Bootstrapped initial Principal administrator account '{}' from environment configuration.", admin.getUsername());
    }
}
