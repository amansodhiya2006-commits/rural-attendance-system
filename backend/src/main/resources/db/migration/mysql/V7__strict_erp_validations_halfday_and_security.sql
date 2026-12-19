-- V7: Sections A-C enforcement, unique (student_id, attendance_date), login lockout, Aadhaar encryption/masking

-- 1. Remove unused Section D classes cleanly and deactivate any linked Section D class
DELETE FROM teacher_class_assignments
WHERE class_id IN (
    SELECT id FROM (
        SELECT c.id FROM classes c
        LEFT JOIN students s ON s.class_id = c.id
        LEFT JOIN attendance_sessions a ON a.class_id = c.id
        WHERE c.section = 'D' AND s.id IS NULL AND a.id IS NULL
    ) AS empty_d
);

DELETE FROM classes
WHERE section = 'D'
  AND id NOT IN (SELECT DISTINCT class_id FROM students)
  AND id NOT IN (SELECT DISTINCT class_id FROM attendance_sessions);

UPDATE classes SET active = FALSE WHERE section = 'D';

-- 2. Add failed_login_attempts & lock_until to users for 5-attempt / 4-hour lockout
ALTER TABLE users
    ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0 AFTER active,
    ADD COLUMN lock_until DATETIME NULL AFTER failed_login_attempts;

-- 3. Add encrypted + masked + hashed Aadhaar columns to students
ALTER TABLE students
    ADD COLUMN aadhaar_encrypted VARCHAR(255) NULL AFTER photo_data,
    ADD COLUMN aadhaar_masked VARCHAR(20) NULL AFTER aadhaar_encrypted,
    ADD COLUMN aadhaar_hash VARCHAR(64) NULL AFTER aadhaar_masked;

-- 4. Add attendance_date directly to attendance_records and enforce UNIQUE (student_id, attendance_date)
ALTER TABLE attendance_records
    ADD COLUMN attendance_date DATE NULL AFTER student_id;

UPDATE attendance_records ar
JOIN attendance_sessions s ON ar.session_id = s.id
SET ar.attendance_date = s.attendance_date
WHERE ar.attendance_date IS NULL;

-- Deduplicate any legacy multi-period rows on same (student_id, attendance_date) keeping latest id
CREATE TEMPORARY TABLE tmp_keep_attendance_ids AS
SELECT MAX(id) AS keep_id
FROM attendance_records
GROUP BY student_id, attendance_date;

DELETE FROM attendance_correction_requests
WHERE record_id NOT IN (SELECT keep_id FROM tmp_keep_attendance_ids);

DELETE FROM attendance_audit_logs
WHERE attendance_record_id NOT IN (SELECT keep_id FROM tmp_keep_attendance_ids);

DELETE FROM attendance_records
WHERE id NOT IN (SELECT keep_id FROM tmp_keep_attendance_ids);

DROP TEMPORARY TABLE tmp_keep_attendance_ids;

ALTER TABLE attendance_records
    MODIFY COLUMN attendance_date DATE NOT NULL,
    ADD CONSTRAINT uk_attendance_record_student_date UNIQUE (student_id, attendance_date);
