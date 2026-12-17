package com.rural.attendance.security;

import com.rural.attendance.exception.BadRequestException;

import java.util.regex.Pattern;

public final class PasswordPolicyValidator {

    // Minimum 8 chars, at least 1 uppercase A-Z, at least 1 special character, no spaces
    private static final Pattern PASSWORD_PATTERN = Pattern.compile("^(?=.*[A-Z])(?=.*[^A-Za-z0-9\\s])\\S{8,100}$");

    private PasswordPolicyValidator() {}

    public static void validate(String password) {
        if (password == null || password.isEmpty()) {
            throw new BadRequestException("Password is required.");
        }
        if (password.contains(" ")) {
            throw new BadRequestException("Password must not contain spaces.");
        }
        if (password.length() < 8) {
            throw new BadRequestException("Password must be at least 8 characters long.");
        }
        if (!PASSWORD_PATTERN.matcher(password).matches()) {
            throw new BadRequestException(
                    "Password must have at least 8 characters, 1 uppercase letter (A-Z), 1 special character (@, #, $, %, &, !, *), and no spaces."
            );
        }
    }
}
