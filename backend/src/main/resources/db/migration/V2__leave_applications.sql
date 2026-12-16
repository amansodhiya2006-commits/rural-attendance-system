-- Flyway Migration V2: Student Multi-Day Leave Applications & Principal Approval Workflow

CREATE TABLE IF NOT EXISTS leave_applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT NOT NULL,
    class_id BIGINT NOT NULL,
    submitted_by BIGINT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(500) NOT NULL,
    attachment_name VARCHAR(255),
    attachment_mime_type VARCHAR(100),
    attachment_data LONGBLOB,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, APPROVED, REJECTED
    reviewed_by BIGINT NULL,
    review_remarks VARCHAR(255),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_leave_student FOREIGN KEY (student_id) REFERENCES students(id),
    CONSTRAINT fk_leave_class FOREIGN KEY (class_id) REFERENCES classes(id),
    CONSTRAINT fk_leave_submitter FOREIGN KEY (submitted_by) REFERENCES users(id),
    CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_leave_status ON leave_applications(status);
CREATE INDEX idx_leave_student_dates ON leave_applications(student_id, start_date, end_date);
CREATE INDEX idx_leave_class_dates ON leave_applications(class_id, start_date, end_date);
