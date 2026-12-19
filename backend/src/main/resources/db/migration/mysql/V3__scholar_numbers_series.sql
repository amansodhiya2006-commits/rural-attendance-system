-- Flyway Migration V3: Convert old admission numbers into sequential Scholar Numbers.

DROP TEMPORARY TABLE IF EXISTS tmp_scholar_seq;

CREATE TEMPORARY TABLE tmp_scholar_seq (
    id BIGINT NOT NULL PRIMARY KEY,
    new_scholar_number VARCHAR(50) NOT NULL
);

INSERT INTO tmp_scholar_seq (id, new_scholar_number)
SELECT
    s.id,
    CONCAT(
        'SCH-',
        LPAD(
            ROW_NUMBER() OVER (ORDER BY s.id) +
            COALESCE((
                SELECT MAX(CAST(SUBSTRING(s2.admission_number, 5) AS UNSIGNED))
                FROM students s2
                WHERE s2.admission_number REGEXP '^SCH-[0-9]+$'
            ), 0),
            3,
            '0'
        )
    )
FROM students s
WHERE s.admission_number REGEXP '(19|20|21)[0-9]{2}'
   OR s.admission_number REGEXP '[0-9]{6,}';

UPDATE students s
JOIN tmp_scholar_seq t ON s.id = t.id
SET s.admission_number = t.new_scholar_number;

DROP TEMPORARY TABLE IF EXISTS tmp_scholar_seq;
