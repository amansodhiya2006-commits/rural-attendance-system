-- Flyway Migration V4: Guardian Email on Students + Low-Attendance Parent Notice Tracking

ALTER TABLE students
    ADD COLUMN guardian_email VARCHAR(150) NULL AFTER guardian_phone;

CREATE TABLE IF NOT EXISTS guardian_notices (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT NOT NULL,
    class_id BIGINT NOT NULL,
    sent_by BIGINT NOT NULL,
    notice_ref VARCHAR(50) NOT NULL UNIQUE,
    attendance_percentage DOUBLE NOT NULL,
    threshold_percentage DOUBLE NOT NULL,
    period_label VARCHAR(80) NOT NULL,
    channel VARCHAR(30) NOT NULL,
    guardian_name VARCHAR(120),
    guardian_phone VARCHAR(20),
    guardian_email VARCHAR(150),
    message_text VARCHAR(1000) NOT NULL,
    delivery_status VARCHAR(40) NOT NULL,
    delivery_detail VARCHAR(300),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notice_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_notice_class FOREIGN KEY (class_id) REFERENCES classes(id),
    CONSTRAINT fk_notice_sender FOREIGN KEY (sent_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_notice_student ON guardian_notices(student_id);
CREATE INDEX idx_notice_class ON guardian_notices(class_id);
