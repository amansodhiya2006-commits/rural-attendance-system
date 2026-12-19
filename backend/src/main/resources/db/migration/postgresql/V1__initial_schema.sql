-- Flyway Migration V1 (PostgreSQL): Complete Initial Schema for Rural Attendance Management System

CREATE TABLE IF NOT EXISTS schools (
    id BIGSERIAL PRIMARY KEY,
    school_name VARCHAR(150) NOT NULL,
    school_code VARCHAR(50) NOT NULL UNIQUE,
    address VARCHAR(255),
    district VARCHAR(100),
    state VARCHAR(100),
    contact_number VARCHAR(10),
    weekly_off_days VARCHAR(60) NOT NULL DEFAULT 'SUNDAY',
    active_academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    phone_number VARCHAR(10),
    teacher_code VARCHAR(30) UNIQUE,
    gender VARCHAR(20),
    qualification VARCHAR(120),
    address VARCHAR(255),
    joining_date DATE,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    lock_until TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS classes (
    id BIGSERIAL PRIMARY KEY,
    school_id BIGINT NOT NULL REFERENCES schools(id),
    class_name VARCHAR(50) NOT NULL,
    section VARCHAR(20) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_class_section_year UNIQUE (school_id, class_name, section, academic_year)
);

CREATE TABLE IF NOT EXISTS students (
    id BIGSERIAL PRIMARY KEY,
    admission_number VARCHAR(50) NOT NULL UNIQUE,
    student_code VARCHAR(30) UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    father_name VARCHAR(120),
    mother_name VARCHAR(120),
    gender VARCHAR(20),
    date_of_birth DATE,
    photo_data TEXT,
    aadhaar_encrypted VARCHAR(255),
    aadhaar_masked VARCHAR(20),
    aadhaar_hash VARCHAR(64),
    roll_number VARCHAR(20),
    class_id BIGINT NOT NULL REFERENCES classes(id),
    admission_date DATE,
    academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    previous_school VARCHAR(150),
    qr_code_uuid VARCHAR(100) NOT NULL UNIQUE,
    guardian_name VARCHAR(120),
    guardian_phone VARCHAR(10),
    emergency_contact VARCHAR(10),
    guardian_email VARCHAR(150),
    village_name VARCHAR(120),
    complete_address VARCHAR(300),
    student_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS teacher_class_assignments (
    id BIGSERIAL PRIMARY KEY,
    teacher_id BIGINT NOT NULL REFERENCES users(id),
    class_id BIGINT NOT NULL REFERENCES classes(id),
    academic_year VARCHAR(20) NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_teacher_class_year UNIQUE (teacher_id, class_id, academic_year)
);

CREATE TABLE IF NOT EXISTS attendance_sessions (
    id BIGSERIAL PRIMARY KEY,
    class_id BIGINT NOT NULL REFERENCES classes(id),
    attendance_date DATE NOT NULL,
    period VARCHAR(20) NOT NULL DEFAULT 'DAILY',
    session_name VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    created_by BIGINT NOT NULL REFERENCES users(id),
    client_session_id VARCHAR(100) UNIQUE,
    submission_timestamp TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_session_class_date_period UNIQUE (class_id, attendance_date, period)
);

CREATE TABLE IF NOT EXISTS attendance_records (
    id BIGSERIAL PRIMARY KEY,
    session_id BIGINT NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES students(id),
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL,
    marking_method VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    recorded_by BIGINT NOT NULL REFERENCES users(id),
    client_operation_id VARCHAR(100) UNIQUE,
    remarks VARCHAR(255),
    sync_status VARCHAR(30) NOT NULL DEFAULT 'SYNCED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_session_student UNIQUE (session_id, student_id),
    CONSTRAINT uk_attendance_record_student_date UNIQUE (student_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS attendance_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    attendance_record_id BIGINT NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
    previous_status VARCHAR(20) NOT NULL,
    new_status VARCHAR(20) NOT NULL,
    changed_by BIGINT NOT NULL REFERENCES users(id),
    change_reason VARCHAR(255) NOT NULL,
    change_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    client_operation_id VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS sync_logs (
    id BIGSERIAL PRIMARY KEY,
    client_operation_id VARCHAR(100) NOT NULL,
    device_identifier VARCHAR(100),
    entity_type VARCHAR(50) NOT NULL,
    sync_status VARCHAR(30) NOT NULL,
    attempt_count INT DEFAULT 1,
    error_message TEXT,
    last_attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leave_applications (
    id BIGSERIAL PRIMARY KEY,
    student_id BIGINT NOT NULL REFERENCES students(id),
    class_id BIGINT NOT NULL REFERENCES classes(id),
    submitted_by BIGINT NOT NULL REFERENCES users(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(500) NOT NULL,
    attachment_name VARCHAR(255),
    attachment_mime_type VARCHAR(100),
    attachment_data BYTEA,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by BIGINT NULL REFERENCES users(id),
    review_remarks VARCHAR(255),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guardian_notices (
    id BIGSERIAL PRIMARY KEY,
    student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    class_id BIGINT NOT NULL REFERENCES classes(id),
    sent_by BIGINT NOT NULL REFERENCES users(id),
    notice_ref VARCHAR(50) NOT NULL UNIQUE,
    attendance_percentage DOUBLE PRECISION NOT NULL,
    threshold_percentage DOUBLE PRECISION NOT NULL,
    period_label VARCHAR(80) NOT NULL,
    channel VARCHAR(30) NOT NULL,
    guardian_name VARCHAR(120),
    guardian_phone VARCHAR(20),
    guardian_email VARCHAR(150),
    message_text VARCHAR(1000) NOT NULL,
    delivery_status VARCHAR(40) NOT NULL,
    delivery_detail VARCHAR(300),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS academic_years (
    id BIGSERIAL PRIMARY KEY,
    year_code VARCHAR(20) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_enrollments (
    id BIGSERIAL PRIMARY KEY,
    student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    class_id BIGINT NOT NULL REFERENCES classes(id),
    academic_year VARCHAR(20) NOT NULL,
    roll_number VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    promoted_from_class_id BIGINT NULL REFERENCES classes(id),
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_student_academic_year UNIQUE (student_id, academic_year)
);

CREATE TABLE IF NOT EXISTS holidays (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    holiday_type VARCHAR(30) NOT NULL DEFAULT 'PUBLIC_HOLIDAY',
    academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    description VARCHAR(300),
    created_by BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_correction_requests (
    id BIGSERIAL PRIMARY KEY,
    record_id BIGINT NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
    session_id BIGINT NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    requested_by BIGINT NOT NULL REFERENCES users(id),
    current_status VARCHAR(20) NOT NULL,
    requested_status VARCHAR(20) NOT NULL,
    reason VARCHAR(300) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by BIGINT NULL REFERENCES users(id),
    review_remarks VARCHAR(255),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_student_class ON students(class_id);
CREATE INDEX IF NOT EXISTS idx_session_class_date ON attendance_sessions(class_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_rec_session ON attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_rec_student ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_sync_op_id ON sync_logs(client_operation_id);
CREATE INDEX IF NOT EXISTS idx_leave_status ON leave_applications(status);
CREATE INDEX IF NOT EXISTS idx_leave_student_dates ON leave_applications(student_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_leave_class_dates ON leave_applications(class_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_notice_student ON guardian_notices(student_id);
CREATE INDEX IF NOT EXISTS idx_notice_class ON guardian_notices(class_id);
CREATE INDEX IF NOT EXISTS idx_holiday_dates ON holidays(start_date, end_date);

-- Initial Reference Data
INSERT INTO academic_years (year_code, start_date, end_date, is_active) VALUES
('2025-2026', '2025-04-01', '2026-03-31', FALSE),
('2026-2027', '2026-04-01', '2027-03-31', TRUE),
('2027-2028', '2027-04-01', '2028-03-31', FALSE)
ON CONFLICT (year_code) DO NOTHING;

INSERT INTO holidays (title, start_date, end_date, holiday_type, academic_year, description)
SELECT 'Republic Day', DATE '2026-01-26', DATE '2026-01-26', 'NATIONAL_HOLIDAY', '2025-2026', 'National Holiday - Republic Day'
WHERE NOT EXISTS (SELECT 1 FROM holidays WHERE title = 'Republic Day' AND start_date = DATE '2026-01-26');

INSERT INTO holidays (title, start_date, end_date, holiday_type, academic_year, description)
SELECT 'Independence Day', DATE '2026-08-15', DATE '2026-08-15', 'NATIONAL_HOLIDAY', '2026-2027', 'National Holiday - Independence Day'
WHERE NOT EXISTS (SELECT 1 FROM holidays WHERE title = 'Independence Day' AND start_date = DATE '2026-08-15');

INSERT INTO holidays (title, start_date, end_date, holiday_type, academic_year, description)
SELECT 'Gandhi Jayanti', DATE '2026-10-02', DATE '2026-10-02', 'NATIONAL_HOLIDAY', '2026-2027', 'National Holiday - Gandhi Jayanti'
WHERE NOT EXISTS (SELECT 1 FROM holidays WHERE title = 'Gandhi Jayanti' AND start_date = DATE '2026-10-02');
