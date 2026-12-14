package com.rural.attendance.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public class EmailOtpRequest {
    @NotBlank(message = "Email address is required")
    @Email(message = "Please enter a valid email address")
    private String email;

    public EmailOtpRequest() {}

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
}
