package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public class CreateStudentRequest {
    @NotBlank(message = "Scholar number is required")
    @Size(min = 3, max = 50, message = "Scholar number must be between 3 and 50 characters")
    @Pattern(regexp = "^[A-Za-z0-9-]+$", message = "Scholar number must contain only letters, numbers, and hyphens")
    private String admissionNumber;

    @NotBlank(message = "Full name is required")
    @Size(min = 2, max = 50, message = "Student name must be between 2 and 50 characters")
    @Pattern(regexp = "^[A-Za-z ]+$", message = "Student name must contain only letters and spaces (no numbers or symbols)")
    private String fullName;

    @Pattern(regexp = "^$|^(Male|Female|Other)$", message = "Gender must be Male, Female, or Other")
    private String gender;

    private LocalDate dateOfBirth;

    @Pattern(regexp = "^$|^[0-9]{1,5}$", message = "Roll number must contain numeric digits only (up to 5 digits)")
    private String rollNumber;

    @NotNull(message = "Class ID is required")
    private Long classId;

    @Pattern(regexp = "^$|^[A-Za-z .'-]{2,120}$", message = "Guardian name must contain only letters and spaces")
    private String guardianName;

    @Pattern(regexp = "^$|^[6-9]\\d{9}$", message = "Guardian phone must be exactly 10 digits starting with 6, 7, 8, or 9")
    private String guardianPhone;

    @Pattern(regexp = "^$|^[6-9]\\d{9}$", message = "Emergency contact must be exactly 10 digits starting with 6, 7, 8, or 9")
    private String emergencyContact;

    @jakarta.validation.constraints.Email(message = "Guardian email must be a valid email address")
    @Size(max = 150, message = "Guardian email must be under 150 characters")
    private String guardianEmail;

    private String studentCode;
    private String fatherName;
    private String motherName;
    private String photoData;
    private LocalDate admissionDate;
    private String academicYear;
    private String previousSchool;
    private String villageName;
    private String completeAddress;
    private String studentStatus;
    private String aadhaarNumber;

    public CreateStudentRequest() {}

    public String getAdmissionNumber() { return admissionNumber; }
    public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }

    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(LocalDate dateOfBirth) { this.dateOfBirth = dateOfBirth; }

    public String getRollNumber() { return rollNumber; }
    public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public String getGuardianName() { return guardianName; }
    public void setGuardianName(String guardianName) { this.guardianName = guardianName; }

    public String getGuardianPhone() { return guardianPhone; }
    public void setGuardianPhone(String guardianPhone) { this.guardianPhone = guardianPhone; }

    public String getEmergencyContact() { return emergencyContact; }
    public void setEmergencyContact(String emergencyContact) { this.emergencyContact = emergencyContact; }

    public String getGuardianEmail() { return guardianEmail; }
    public void setGuardianEmail(String guardianEmail) { this.guardianEmail = guardianEmail; }

    public String getStudentCode() { return studentCode; }
    public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

    public String getFatherName() { return fatherName; }
    public void setFatherName(String fatherName) { this.fatherName = fatherName; }

    public String getMotherName() { return motherName; }
    public void setMotherName(String motherName) { this.motherName = motherName; }

    public String getPhotoData() { return photoData; }
    public void setPhotoData(String photoData) { this.photoData = photoData; }

    public LocalDate getAdmissionDate() { return admissionDate; }
    public void setAdmissionDate(LocalDate admissionDate) { this.admissionDate = admissionDate; }

    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }

    public String getPreviousSchool() { return previousSchool; }
    public void setPreviousSchool(String previousSchool) { this.previousSchool = previousSchool; }

    public String getVillageName() { return villageName; }
    public void setVillageName(String villageName) { this.villageName = villageName; }

    public String getCompleteAddress() { return completeAddress; }
    public void setCompleteAddress(String completeAddress) { this.completeAddress = completeAddress; }

    public String getStudentStatus() { return studentStatus; }
    public void setStudentStatus(String studentStatus) { this.studentStatus = studentStatus; }

    public String getAadhaarNumber() { return aadhaarNumber; }
    public void setAadhaarNumber(String aadhaarNumber) { this.aadhaarNumber = aadhaarNumber; }
}
