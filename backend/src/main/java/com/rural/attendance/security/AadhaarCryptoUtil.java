package com.rural.attendance.security;

import com.rural.attendance.exception.BadRequestException;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Encrypts 12-digit Aadhaar numbers with AES-256-GCM at rest, hashes for equality lookup,
 * and returns masked display strings (XXXX-XXXX-1234).
 */
public final class AadhaarCryptoUtil {

    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private AadhaarCryptoUtil() {}

    public static String normalizeAndValidate(String rawAadhaar) {
        if (rawAadhaar == null || rawAadhaar.isBlank()) {
            return null;
        }
        String digits = rawAadhaar.replaceAll("[\\s-]", "");
        if (!digits.matches("^\\d{12}$")) {
            throw new BadRequestException("Aadhaar number must be exactly 12 numeric digits.");
        }
        if (digits.matches("^(\\d)\\1{11}$") || digits.startsWith("0") || digits.startsWith("1")) {
            throw new BadRequestException("Invalid Aadhaar number format (cannot start with 0 or 1 or repeat identical digits).");
        }
        return digits;
    }

    public static String mask(String digits12) {
        if (digits12 == null || digits12.length() != 12) {
            return null;
        }
        return "XXXX-XXXX-" + digits12.substring(8);
    }

    public static String hash(String digits12, String secret) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update((secret != null ? secret : "rural-aadhaar-salt").getBytes(StandardCharsets.UTF_8));
            byte[] digest = md.digest(digits12.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to hash Aadhaar", ex);
        }
    }

    public static String encrypt(String digits12, String secret) {
        try {
            SecretKey key = deriveKey(secret);
            byte[] iv = new byte[GCM_IV_LENGTH];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(digits12.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + cipherBytes.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(cipherBytes, 0, combined, iv.length, cipherBytes.length);
            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt Aadhaar", ex);
        }
    }

    private static SecretKey deriveKey(String secret) throws Exception {
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        byte[] keyBytes = sha.digest((secret != null ? secret : "rural-attendance-aadhaar-secret").getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(keyBytes, "AES");
    }
}
