package com.rural.attendance.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rural.attendance.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

@Service
public class GoogleTokenVerifierService {

    @Value("${app.google.client-id:}")
    private String googleClientId;

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public GoogleTokenVerifierService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean isConfigured() {
        return StringUtils.hasText(googleClientId);
    }

    public String getGoogleClientId() {
        return googleClientId;
    }

    public GoogleUserInfo verifyIdToken(String idToken) {
        if (!isConfigured()) {
            throw new BadRequestException("Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID)");
        }
        if (!StringUtils.hasText(idToken)) {
            throw new BadRequestException("Google ID token is required");
        }

        try {
            String encodedToken = URLEncoder.encode(idToken.trim(), StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodedToken))
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new BadRequestException("Invalid or expired Google Sign-In token");
            }

            JsonNode payload = objectMapper.readTree(response.body());
            String audience = payload.path("aud").asText("");
            String email = payload.path("email").asText("");
            String emailVerified = payload.path("email_verified").asText("");
            long expSeconds = payload.path("exp").asLong(0L);
            String name = payload.path("name").asText("");

            if (!googleClientId.trim().equals(audience)) {
                throw new BadRequestException("Google token audience mismatch");
            }
            if (!"true".equalsIgnoreCase(emailVerified)) {
                throw new BadRequestException("Google account email is not verified");
            }
            if (!StringUtils.hasText(email)) {
                throw new BadRequestException("Google token did not include an email address");
            }
            if (expSeconds > 0 && (expSeconds * 1000L) < System.currentTimeMillis()) {
                throw new BadRequestException("Google Sign-In token has expired");
            }

            return new GoogleUserInfo(email.trim().toLowerCase(), name);
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadRequestException("Failed to verify Google Sign-In token: " + ex.getMessage());
        }
    }

    public record GoogleUserInfo(String email, String name) {}
}
