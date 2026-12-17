package com.rural.attendance.dto;

import java.util.ArrayList;
import java.util.List;

public class StudentImportRequest {
    private Long defaultClassId;
    private List<StudentCsvRowDto> rows = new ArrayList<>();

    public StudentImportRequest() {}

    public Long getDefaultClassId() { return defaultClassId; }
    public void setDefaultClassId(Long defaultClassId) { this.defaultClassId = defaultClassId; }

    public List<StudentCsvRowDto> getRows() { return rows; }
    public void setRows(List<StudentCsvRowDto> rows) { this.rows = rows; }

    public static class StudentCsvRowDto {
        private String admissionNumber;
        private String scholarNumber;
        private String fullName;
        private String gender;
        private String rollNumber;
        private Long classId;
        private String className;
        private String section;
        private String guardianName;
        private String guardianPhone;
        private String guardianEmail;

        public StudentCsvRowDto() {}

        public String getAdmissionNumber() { return admissionNumber; }
        public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

        public String getScholarNumber() { return scholarNumber; }
        public void setScholarNumber(String scholarNumber) { this.scholarNumber = scholarNumber; }

        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }

        public String getGender() { return gender; }
        public void setGender(String gender) { this.gender = gender; }

        public String getRollNumber() { return rollNumber; }
        public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

        public Long getClassId() { return classId; }
        public void setClassId(Long classId) { this.classId = classId; }

        public String getClassName() { return className; }
        public void setClassName(String className) { this.className = className; }

        public String getSection() { return section; }
        public void setSection(String section) { this.section = section; }

        public String getGuardianName() { return guardianName; }
        public void setGuardianName(String guardianName) { this.guardianName = guardianName; }

        public String getGuardianPhone() { return guardianPhone; }
        public void setGuardianPhone(String guardianPhone) { this.guardianPhone = guardianPhone; }

        public String getGuardianEmail() { return guardianEmail; }
        public void setGuardianEmail(String guardianEmail) { this.guardianEmail = guardianEmail; }
    }
}
