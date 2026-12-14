package com.rural.attendance;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rural.attendance.service.SmsOtpService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class SmsOtpServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void isConfigured_returnsFalseWhenCredentialsMissing() {
        SmsOtpService unconfigured = new SmsOtpService(objectMapper, true, "", "", "", "", "");
        assertFalse(unconfigured.isConfigured());

        SmsOtpService.SmsDeliveryResult res = unconfigured.sendOtpSms("9826022334", "123456", "Teacher", 5);
        assertFalse(res.delivered());
        assertTrue(res.detail().contains("not configured"));
    }

    @Test
    void sendOtpSms_postsFormPayloadWithBasicAuthAndParsesTwilioResponse() throws Exception {
        AtomicReference<String> capturedAuth = new AtomicReference<>();
        AtomicReference<String> capturedBody = new AtomicReference<>();
        AtomicReference<String> capturedPath = new AtomicReference<>();

        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/", exchange -> {
            capturedPath.set(exchange.getRequestURI().getPath());
            capturedAuth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));

            byte[] resp = "{\"sid\":\"SM1234567890\",\"status\":\"queued\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(201, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();

        try {
            String baseUrl = "http://localhost:" + server.getAddress().getPort();
            SmsOtpService service = new SmsOtpService(
                    objectMapper,
                    true,
                    "AC_TEST_SID",
                    "test_auth_token",
                    "+15005550006",
                    "",
                    baseUrl
            );
            assertTrue(service.isConfigured());

            SmsOtpService.SmsDeliveryResult result = service.sendOtpSms("9826022334", "654321", "Sunita", 5);
            assertTrue(result.delivered());
            assertEquals("/2010-04-01/Accounts/AC_TEST_SID/Messages.json", capturedPath.get());

            String expectedAuth = "Basic " + Base64.getEncoder()
                    .encodeToString("AC_TEST_SID:test_auth_token".getBytes(StandardCharsets.UTF_8));
            assertEquals(expectedAuth, capturedAuth.get());

            String decodedForm = URLDecoder.decode(capturedBody.get(), StandardCharsets.UTF_8);
            assertTrue(decodedForm.contains("To=+919826022334"));
            assertTrue(decodedForm.contains("From=+15005550006"));
            assertTrue(decodedForm.contains("654321"));
        } finally {
            server.stop(0);
        }
    }
}
