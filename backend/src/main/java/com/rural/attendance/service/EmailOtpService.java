package com.rural.attendance.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class EmailOtpService {

    private static final Logger log = LoggerFactory.getLogger(EmailOtpService.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${app.mailer.enabled:true}")
    private boolean mailerEnabled;

    @Value("${app.mailer.url:http://localhost:5001}")
    private String mailerUrl;

    @Value("${app.mailer.secret:}")
    private String mailerSecret;

    public EmailOtpService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    public EmailDeliveryResult sendOtpEmail(String toEmail, String otp, String userName, int expiresInMinutes) {
        if (!mailerEnabled || mailerUrl == null || mailerUrl.isBlank()) {
            return new EmailDeliveryResult(false, "Nodemailer service is disabled or MAILER_URL is not configured.");
        }

        try {
            String endpoint = mailerUrl.replaceAll("/+$", "") + "/send-otp";
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("to", toEmail);
            body.put("otp", otp);
            body.put("userName", userName);
            body.put("expiresInMinutes", expiresInMinutes);

            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)));

            if (mailerSecret != null && !mailerSecret.isBlank()) {
                reqBuilder.header("x-mailer-secret", mailerSecret);
            }

            HttpResponse<String> response = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return new EmailDeliveryResult(true, "Email OTP sent via Nodemailer SMTP");
            }

            String errMsg = "Mailer returned HTTP " + response.statusCode();
            try {
                JsonNode json = objectMapper.readTree(response.body());
                if (json.has("message")) {
                    errMsg = json.path("message").asText();
                }
            } catch (Exception ignored) {}

            log.warn("Nodemailer service could not deliver email OTP to {}: {}", toEmail, errMsg);
            return new EmailDeliveryResult(false, errMsg);
        } catch (Exception ex) {
            log.warn("Nodemailer service unreachable at {}: {}", mailerUrl, ex.getMessage());
            return new EmailDeliveryResult(false, "Nodemailer service unreachable: " + ex.getMessage());
        }
    }

    public EmailDeliveryResult sendNoticeEmail(Map<String, Object> payload) {
        if (!mailerEnabled || mailerUrl == null || mailerUrl.isBlank()) {
            return new EmailDeliveryResult(false, "Nodemailer service is disabled.");
        }
        try {
            String endpoint = mailerUrl.replaceAll("/+$", "") + "/send-notice";
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)));

            if (mailerSecret != null && !mailerSecret.isBlank()) {
                reqBuilder.header("x-mailer-secret", mailerSecret);
            }

            HttpResponse<String> response = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return new EmailDeliveryResult(true, "Notice email dispatched via Nodemailer SMTP");
            }
            String errMsg = "Mailer returned HTTP " + response.statusCode();
            try {
                JsonNode json = objectMapper.readTree(response.body());
                if (json.has("message")) errMsg = json.path("message").asText();
            } catch (Exception ignored) {}
            return new EmailDeliveryResult(false, errMsg);
        } catch (Exception ex) {
            return new EmailDeliveryResult(false, "Nodemailer service unreachable: " + ex.getMessage());
        }
    }

    public record EmailDeliveryResult(boolean delivered, String detail) {}
}
