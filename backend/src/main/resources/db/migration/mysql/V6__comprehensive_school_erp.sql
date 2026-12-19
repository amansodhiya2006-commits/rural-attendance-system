-- Flyway Migration V6: Full School ERP Schema (10-digit Indian mobile VARCHAR(10), Teacher/Student Profiles, Holidays, Academic Years, Enrollments, Past-Date Correction Requests)

-- 1. Schools table updates (weekly off & active academic year + 10-digit contact)
ALTER TABLE schools
    ADD COLUMN weekly_off_days VARCHAR(60) NOT NULL DEFAULT 'SUNDAY',
    ADD COLUMN active_academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027';

UPDATE schools
SET contact_number = RIGHT(REPLACE(REPLACE(REPLACE(COALESCE(contact_number, ''), ' ', ''), '-', ''), '+91', ''), 10)
WHERE contact_number IS NOT NULL AND contact_number <> '';

ALTER TABLE schools
    MODIFY COLUMN contact_number VARCHAR(10) NULL;

-- 2. Users table updates (Teacher ID, full teacher profile fields, strict 10-digit mobile)
ALTER TABLE users
    ADD COLUMN teacher_code VARCHAR(30) NULL UNIQUE,
    ADD COLUMN gender VARCHAR(20) NULL,
    ADD COLUMN qualification VARCHAR(120) NULL,
    ADD COLUMN address VARCHAR(255) NULL,
    ADD COLUMN joining_date DATE NULL,
    ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users
SET phone_number = RIGHT(REPLACE(REPLACE(REPLACE(COALESCE(phone_number, ''), ' ', ''), '-', ''), '+91', ''), 10)
WHERE phone_number IS NOT NULL AND phone_number <> '';

ALTER TABLE users
    MODIFY COLUMN phone_number VARCHAR(10) NULL;

UPDATE users
SET teacher_code = CONCAT('TCH-', LPAD(id, 3, '0'))
WHERE role = 'ROLE_TEACHER' AND teacher_code IS NULL;

UPDATE users
SET teacher_code = CONCAT('ADM-', LPAD(id, 3, '0'))
WHERE role = 'ROLE_ADMIN' AND teacher_code IS NULL;

-- 3. Students table updates (full personal, academic, contact, photo, status fields + 10-digit mobile)
ALTER TABLE students
    ADD COLUMN student_code VARCHAR(30) NULL UNIQUE,
    ADD COLUMN father_name VARCHAR(120) NULL,
    ADD COLUMN mother_name VARCHAR(120) NULL,
    ADD COLUMN photo_data MEDIUMTEXT NULL,
    ADD COLUMN admission_date DATE NULL,
    ADD COLUMN academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    ADD COLUMN previous_school VARCHAR(150) NULL,
    ADD COLUMN emergency_contact VARCHAR(10) NULL,
    ADD COLUMN village_name VARCHAR(120) NULL,
    ADD COLUMN complete_address VARCHAR(300) NULL,
    ADD COLUMN student_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

UPDATE students
SET guardian_phone = RIGHT(REPLACE(REPLACE(REPLACE(COALESCE(guardian_phone, ''), ' ', ''), '-', ''), '+91', ''), 10)
WHERE guardian_phone IS NOT NULL AND guardian_phone <> '';

UPDATE students
SET guardian_phone = NULL
WHERE guardian_phone IS NOT NULL AND guardian_phone NOT REGEXP '^[6-9][0-9]{9}$';

ALTER TABLE students
    MODIFY COLUMN guardian_phone VARCHAR(10) NULL;

UPDATE students
SET student_code = CONCAT('STU-', LPAD(id, 4, '0'))
WHERE student_code IS NULL;

UPDATE students
SET father_name = COALESCE(father_name, guardian_name),
    student_status = CASE WHEN active = TRUE THEN 'ACTIVE' ELSE 'INACTIVE' END;

-- 4. Academic Years Table
CREATE TABLE IF NOT EXISTS academic_years (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    year_code VARCHAR(20) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO academic_years (year_code, start_date, end_date, is_active) VALUES
('2025-2026', '2025-04-01', '2026-03-31', FALSE),
('2026-2027', '2026-04-01', '2027-03-31', TRUE),
('2027-2028', '2027-04-01', '2028-03-31', FALSE);

-- 5. Student Enrollments per Academic Year (1 active class section per student per academic year)
CREATE TABLE IF NOT EXISTS student_enrollments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT NOT NULL,
    class_id BIGINT NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    roll_number VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, PROMOTED, TRANSFERRED
    promoted_from_class_id BIGINT NULL,
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_enr_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_enr_class FOREIGN KEY (class_id) REFERENCES classes(id),
    CONSTRAINT fk_enr_prev_class FOREIGN KEY (promoted_from_class_id) REFERENCES classes(id),
    CONSTRAINT uk_student_academic_year UNIQUE (student_id, academic_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO student_enrollments (student_id, class_id, academic_year, roll_number, status)
SELECT s.id, s.class_id, s.academic_year, s.roll_number, s.student_status
FROM students s;

-- 6. Holidays & Discarded Days Table
CREATE TABLE IF NOT EXISTS holidays (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    holiday_type VARCHAR(30) NOT NULL DEFAULT 'PUBLIC_HOLIDAY', -- NATIONAL_HOLIDAY, PUBLIC_HOLIDAY, SCHOOL_VACATION, DISCARDED_DAY
    academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    description VARCHAR(300),
    created_by BIGINT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_holiday_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_holiday_dates ON holidays(start_date, end_date);

INSERT IGNORE INTO holidays (title, start_date, end_date, holiday_type, academic_year, description) VALUES
('Republic Day', '2026-01-26', '2026-01-26', 'NATIONAL_HOLIDAY', '2025-2026', 'National Holiday - Republic Day'),
('Independence Day', '2026-08-15', '2026-08-15', 'NATIONAL_HOLIDAY', '2026-2027', 'National Holiday - Independence Day'),
('Gandhi Jayanti', '2026-10-02', '2026-10-02', 'NATIONAL_HOLIDAY', '2026-2027', 'National Holiday - Gandhi Jayanti');

-- 7. Past-Date Teacher Attendance Correction Requests (Principal Approval Workflow)
CREATE TABLE IF NOT EXISTS attendance_correction_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    record_id BIGINT NOT NULL,
    session_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    requested_by BIGINT NOT NULL,
    current_status VARCHAR(20) NOT NULL,
    requested_status VARCHAR(20) NOT NULL,
    reason VARCHAR(300) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, APPROVED, REJECTED
    reviewed_by BIGINT NULL,
    review_remarks VARCHAR(255),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_corr_record FOREIGN KEY (record_id) REFERENCES attendance_records(id) ON DELETE CASCADE,
    CONSTRAINT fk_corr_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_corr_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_corr_requester FOREIGN KEY (requested_by) REFERENCES users(id),
    CONSTRAINT fk_corr_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
