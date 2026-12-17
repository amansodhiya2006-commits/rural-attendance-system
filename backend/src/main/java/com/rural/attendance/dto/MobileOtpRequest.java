package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class MobileOtpRequest {
    @NotBlank(message = "Mobile number is required")
    @Pattern(regexp = "^[7-9]\\d{9}$", message = "Mobile number must be exactly 10 digits starting with 7, 8, or 9")
    private String phoneNumber;

    public MobileOtpRequest() {}

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }
}
