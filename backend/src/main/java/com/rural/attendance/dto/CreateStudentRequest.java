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
    @Size(min = 2, max = 120, message = "Student name must be between 2 and 120 characters")
    @Pattern(regexp = "^[A-Za-z .'-]+$", message = "Student name must contain only letters and spaces (no numbers)")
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

    @Pattern(regexp = "^$|^(\\+91[\\-\\s]?)?[6-9]\\d{9}$", message = "Guardian phone must be a valid 10-digit mobile number")
    private String guardianPhone;

    @jakarta.validation.constraints.Email(message = "Guardian email must be a valid email address")
    @Size(max = 150, message = "Guardian email must be under 150 characters")
    private String guardianEmail;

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

    public String getGuardianEmail() { return guardianEmail; }
    public void setGuardianEmail(String guardianEmail) { this.guardianEmail = guardianEmail; }
}
