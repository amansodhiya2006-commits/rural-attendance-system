package com.rural.attendance.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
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
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SmsOtpService {

    private static final Logger log = LoggerFactory.getLogger(SmsOtpService.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${app.twilio.enabled:true}")
    private boolean twilioEnabled = true;

    @Value("${app.twilio.account-sid:}")
    private String accountSid = "";

    @Value("${app.twilio.auth-token:}")
    private String authToken = "";

    @Value("${app.twilio.from-number:}")
    private String fromNumber = "";

    @Value("${app.twilio.messaging-service-sid:}")
    private String messagingServiceSid = "";

    @Value("${app.twilio.api-base-url:https://api.twilio.com}")
    private String apiBaseUrl = "https://api.twilio.com";

    @Autowired
    public SmsOtpService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    public SmsOtpService(ObjectMapper objectMapper,
                         boolean twilioEnabled,
                         String accountSid,
                         String authToken,
                         String fromNumber,
                         String messagingServiceSid,
                         String apiBaseUrl) {
        this(objectMapper);
        this.twilioEnabled = twilioEnabled;
        this.accountSid = accountSid != null ? accountSid : "";
        this.authToken = authToken != null ? authToken : "";
        this.fromNumber = fromNumber != null ? fromNumber : "";
        this.messagingServiceSid = messagingServiceSid != null ? messagingServiceSid : "";
        this.apiBaseUrl = (apiBaseUrl != null && !apiBaseUrl.isBlank()) ? apiBaseUrl : "https://api.twilio.com";
    }

    public boolean isConfigured() {
        return twilioEnabled
                && StringUtils.hasText(accountSid)
                && StringUtils.hasText(authToken)
                && (StringUtils.hasText(fromNumber) || StringUtils.hasText(messagingServiceSid));
    }

    public SmsDeliveryResult sendOtpSms(String normalized10DigitIndianPhone, String otp, String userName, int expiresInMinutes) {
        if (!isConfigured()) {
            return new SmsDeliveryResult(
                    false,
                    "Twilio SMS credentials are not configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER)."
            );
        }

        try {
            String trimmedSid = accountSid.trim();
            String endpoint = apiBaseUrl.replaceAll("/+$", "") + "/2010-04-01/Accounts/" + trimmedSid + "/Messages.json";
            String toE164 = "+91" + normalized10DigitIndianPhone;
            String safeName = StringUtils.hasText(userName) ? userName.trim() : "User";

            String smsBody = String.format(
                    "Hello %s, your Adarsh Gramin Vidyalaya Attendance Portal OTP is %s. Valid for %d minutes. Do not share this code.",
                    safeName, otp, expiresInMinutes
            );

            Map<String, String> formParams = new LinkedHashMap<>();
            formParams.put("To", toE164);
            if (StringUtils.hasText(messagingServiceSid)) {
                formParams.put("MessagingServiceSid", messagingServiceSid.trim());
            } else {
                formParams.put("From", fromNumber.trim());
            }
            formParams.put("Body", smsBody);

            String encodedBody = formParams.entrySet().stream()
                    .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "="
                            + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                    .collect(Collectors.joining("&"));

            String credentials = trimmedSid + ":" + authToken.trim();
            String basicAuth = "Basic " + Base64.getEncoder()
                    .encodeToString(credentials.getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", basicAuth)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(encodedBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return new SmsDeliveryResult(true, "SMS OTP sent via Twilio");
            }

            String errMsg = "Twilio returned HTTP " + response.statusCode();
            try {
                JsonNode json = objectMapper.readTree(response.body());
                if (json.has("message")) {
                    errMsg = json.path("message").asText();
                }
            } catch (Exception ignored) {}

            log.warn("Twilio failed to send SMS OTP to ******{}: {}", normalized10DigitIndianPhone.substring(6), errMsg);
            return new SmsDeliveryResult(false, errMsg);
        } catch (Exception ex) {
            log.warn("Twilio SMS request failed: {}", ex.getMessage());
            return new SmsDeliveryResult(false, "Twilio SMS request failed: " + ex.getMessage());
        }
    }

    public SmsDeliveryResult sendCustomSms(String rawPhone, String smsBody) {
        if (!isConfigured()) {
            return new SmsDeliveryResult(
                    false,
                    "Twilio SMS credentials are not configured."
            );
        }
        String digits = rawPhone != null ? rawPhone.replaceAll("\\D", "") : "";
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        } else if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        if (!digits.matches("^[6-9]\\d{9}$")) {
            return new SmsDeliveryResult(false, "Guardian mobile number must be exactly 10 digits starting with 6, 7, 8, or 9.");
        }
        try {
            String trimmedSid = accountSid.trim();
            String endpoint = apiBaseUrl.replaceAll("/+$", "") + "/2010-04-01/Accounts/" + trimmedSid + "/Messages.json";
            String toE164 = "+91" + digits;

            Map<String, String> formParams = new LinkedHashMap<>();
            formParams.put("To", toE164);
            if (StringUtils.hasText(messagingServiceSid)) {
                formParams.put("MessagingServiceSid", messagingServiceSid.trim());
            } else {
                formParams.put("From", fromNumber.trim());
            }
            formParams.put("Body", smsBody);

            String encodedBody = formParams.entrySet().stream()
                    .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "="
                            + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                    .collect(Collectors.joining("&"));

            String credentials = trimmedSid + ":" + authToken.trim();
            String basicAuth = "Basic " + Base64.getEncoder()
                    .encodeToString(credentials.getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", basicAuth)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(encodedBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return new SmsDeliveryResult(true, "SMS alert delivered via Twilio");
            }
            String errMsg = "Twilio returned HTTP " + response.statusCode();
            try {
                JsonNode json = objectMapper.readTree(response.body());
                if (json.has("message")) errMsg = json.path("message").asText();
            } catch (Exception ignored) {}
            return new SmsDeliveryResult(false, errMsg);
        } catch (Exception ex) {
            return new SmsDeliveryResult(false, "Twilio SMS request failed: " + ex.getMessage());
        }
    }

    public record SmsDeliveryResult(boolean delivered, String detail) {}
}
