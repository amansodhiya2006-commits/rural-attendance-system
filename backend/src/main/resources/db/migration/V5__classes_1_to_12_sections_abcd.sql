-- Flyway Migration V5: Ensure School has Classes 1 to 12 with exactly four sections (A, B, C, D)

INSERT IGNORE INTO classes (school_id, class_name, section, academic_year, active)
SELECT s.id, cls.class_name, sec.section, '2026-2027', TRUE
FROM schools s
CROSS JOIN (
    SELECT 'Class 1' AS class_name UNION ALL
    SELECT 'Class 2' UNION ALL
    SELECT 'Class 3' UNION ALL
    SELECT 'Class 4' UNION ALL
    SELECT 'Class 5' UNION ALL
    SELECT 'Class 6' UNION ALL
    SELECT 'Class 7' UNION ALL
    SELECT 'Class 8' UNION ALL
    SELECT 'Class 9' UNION ALL
    SELECT 'Class 10' UNION ALL
    SELECT 'Class 11' UNION ALL
    SELECT 'Class 12'
) cls
CROSS JOIN (
    SELECT 'A' AS section UNION ALL
    SELECT 'B' UNION ALL
    SELECT 'C' UNION ALL
    SELECT 'D'
) sec
WHERE s.id = 1;

-- Normalize seeded/existing +91 formatted phone numbers to exact 10 digits
UPDATE students
SET guardian_phone = RIGHT(REPLACE(REPLACE(REPLACE(guardian_phone, ' ', ''), '-', ''), '+91', ''), 10)
WHERE guardian_phone IS NOT NULL
  AND guardian_phone <> ''
  AND LENGTH(REPLACE(REPLACE(REPLACE(guardian_phone, ' ', ''), '-', ''), '+91', '')) = 10;
