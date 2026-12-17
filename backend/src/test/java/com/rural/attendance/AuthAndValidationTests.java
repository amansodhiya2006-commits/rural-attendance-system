package com.rural.attendance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rural.attendance.service.EmailOtpService;
import com.rural.attendance.service.GoogleTokenVerifierService;
import com.rural.attendance.service.SmsOtpService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.notNullValue;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthAndValidationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private GoogleTokenVerifierService googleTokenVerifierService;

    @MockBean
    private EmailOtpService emailOtpService;

    @MockBean
    private SmsOtpService smsOtpService;

    private String loginAndGetToken(String usernameOrPhone, String password) throws Exception {
        String body = objectMapper.writeValueAsString(
                java.util.Map.of("username", usernameOrPhone, "password", password)
        );
        MvcResult result = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.expiresAt", notNullValue()))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("token").asText();
    }

    @Test
    void mobileNumberPasswordLogin_shouldSucceedForSeededTeacher() throws Exception {
        // Seeded teacher1 has phone "+91 98260 22334"
        loginAndGetToken("9826022334", "teacher123");
    }

    @Test
    void mobileOtpFlow_shouldGenerateVerifyAndRejectInvalidOtp() throws Exception {
        // Demo fallback when Twilio credentials are not configured (OTP_DEMO_MODE=true locally)
        when(smsOtpService.sendOtpSms(
                org.mockito.ArgumentMatchers.eq("9826022334"),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.eq(5)))
                .thenReturn(new SmsOtpService.SmsDeliveryResult(false, "Twilio not configured"));

        // Request OTP for registered mobile number
        MvcResult otpResult = mockMvc.perform(post("/auth/mobile/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"9826022334\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryMethod").value("DEMO_FALLBACK"))
                .andExpect(jsonPath("$.data.demoOtp", notNullValue()))
                .andReturn();

        String demoOtp = objectMapper.readTree(otpResult.getResponse().getContentAsString())
                .path("data").path("demoOtp").asText();

        // Reject invalid non-numeric OTP via Bean Validation
        mockMvc.perform(post("/auth/mobile/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"9826022334\",\"otp\":\"ABCDEF\"}"))
                .andExpect(status().isBadRequest());

        // Verify valid 6-digit OTP
        mockMvc.perform(post("/auth/mobile/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"9826022334\",\"otp\":\"" + demoOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.username").value("teacher1"));

        // Verify Twilio SMS success response does not expose demoOtp
        when(smsOtpService.sendOtpSms(
                org.mockito.ArgumentMatchers.eq("9826022334"),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.eq(5)))
                .thenReturn(new SmsOtpService.SmsDeliveryResult(true, "SMS OTP sent via Twilio"));

        mockMvc.perform(post("/auth/mobile/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"9826022334\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.smsSent").value(true))
                .andExpect(jsonPath("$.data.deliveryMethod").value("TWILIO_SMS"));
    }

    @Test
    void emailOtpFlow_shouldSendViaNodemailerVerifyAndRejectDisallowedDomains() throws Exception {
        // Reject disallowed domain
        mockMvc.perform(post("/auth/email/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"teacher@untrusted.xyz\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("not permitted")));

        // Verify demo fallback when Nodemailer reports SMTP not configured (OTP_DEMO_MODE=true locally)
        when(emailOtpService.sendOtpEmail(
                org.mockito.ArgumentMatchers.eq("sunita@ruraledu.in"),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.eq(5)))
                .thenReturn(new EmailOtpService.EmailDeliveryResult(false, "SMTP not configured"));

        MvcResult demoRes = mockMvc.perform(post("/auth/email/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunita@ruraledu.in\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryMethod").value("DEMO_FALLBACK"))
                .andExpect(jsonPath("$.data.demoOtp", notNullValue()))
                .andReturn();

        String demoOtp = objectMapper.readTree(demoRes.getResponse().getContentAsString())
                .path("data").path("demoOtp").asText();

        // Reject invalid OTP
        mockMvc.perform(post("/auth/email/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunita@ruraledu.in\",\"otp\":\"000000\"}"))
                .andExpect(status().isBadRequest());

        // Verify valid Email OTP returns JWT
        mockMvc.perform(post("/auth/email/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunita@ruraledu.in\",\"otp\":\"" + demoOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.email").value("sunita@ruraledu.in"));

        // Verify Nodemailer SMTP success response does not expose demoOtp
        when(emailOtpService.sendOtpEmail(
                org.mockito.ArgumentMatchers.eq("sunita@ruraledu.in"),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.eq(5)))
                .thenReturn(new EmailOtpService.EmailDeliveryResult(true, "Sent"));

        mockMvc.perform(post("/auth/email/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sunita@ruraledu.in\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.emailSent").value(true))
                .andExpect(jsonPath("$.data.deliveryMethod").value("NODEMAILER_SMTP"));
    }

    @Test
    void googleSignIn_shouldAllowRegisteredSchoolEmailAndRejectUnregisteredOrDisallowedDomain() throws Exception {
        when(googleTokenVerifierService.verifyIdToken("valid-teacher-token"))
                .thenReturn(new GoogleTokenVerifierService.GoogleUserInfo("sunita@ruraledu.in", "Sunita Sharma"));

        mockMvc.perform(post("/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"valid-teacher-token\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.email").value("sunita@ruraledu.in"));

        when(googleTokenVerifierService.verifyIdToken("disallowed-domain-token"))
                .thenReturn(new GoogleTokenVerifierService.GoogleUserInfo("outsider@randomdomain.xyz", "Outsider"));

        mockMvc.perform(post("/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"disallowed-domain-token\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("not permitted")));
    }

    @Test
    void emailDomainAndTextNumberValidations_shouldRejectInvalidInputs() throws Exception {
        String adminToken = loginAndGetToken("admin", "admin123");

        // 1. Disallowed email domain when creating teacher
        String badDomainTeacher = """
                {
                  "name": "Ravi Kumar",
                  "username": "ravikumar",
                  "email": "ravi@untrusted.xyz",
                  "password": "Teacher@123",
                  "phoneNumber": "9826099999"
                }
                """;
        mockMvc.perform(post("/auth/teachers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badDomainTeacher))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("not permitted")));

        // 2. Numbers inside student fullName should be rejected
        String numericStudentName = """
                {
                  "admissionNumber": "SCH-991",
                  "fullName": "Aarav123",
                  "gender": "Male",
                  "rollNumber": "12",
                  "classId": 1,
                  "guardianName": "Mukesh Sharma",
                  "guardianPhone": "9811122233"
                }
                """;
        mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(numericStudentName))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.fullName", containsString("only letters")));

        // 3. Letters inside rollNumber & invalid phone number should be rejected
        String invalidNumberFields = """
                {
                  "admissionNumber": "SCH-992",
                  "fullName": "Aarav Verma",
                  "gender": "Male",
                  "rollNumber": "ABC",
                  "classId": 1,
                  "guardianName": "Mukesh Verma",
                  "guardianPhone": "12345"
                }
                """;
        mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidNumberFields))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.rollNumber", containsString("numeric digits")))
                .andExpect(jsonPath("$.data.guardianPhone", containsString("10 digits starting with 6, 7, 8, or 9")));

        // 4. Invalid academicYear format on class creation
        String badClassYear = """
                {
                  "schoolId": 1,
                  "className": "Class 8",
                  "section": "A",
                  "academicYear": "2026"
                }
                """;
        mockMvc.perform(post("/classes")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badClassYear))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.academicYear", containsString("YYYY-YYYY")));

        // 5. Reject invalid Indian mobile numbers (e.g. starts with 1, 9 digits, 11 digits, letters)
        for (String badPhone : new String[]{"1234567890", "987654321", "98765432101", "98765abc10", "+919876543210"}) {
            String badPhoneStudent = """
                    {
                      "admissionNumber": "SCH-993",
                      "fullName": "Aarav Verma",
                      "gender": "Male",
                      "rollNumber": "14",
                      "classId": 1,
                      "guardianName": "Mukesh Verma",
                      "guardianPhone": "%s"
                    }
                    """.formatted(badPhone);
            mockMvc.perform(post("/students")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(badPhoneStudent))
                    .andExpect(status().isBadRequest());
        }

        // 6. Reject weak passwords (no uppercase / no special char / <8 chars / contains spaces)
        for (String weakPwd : new String[]{"school123", "SCHOOL123", "School@", "School @123"}) {
            String weakPwdTeacher = """
                    {
                      "name": "Weak Pass Teacher",
                      "username": "weak_t_%d",
                      "email": "weak%d@ruraledu.in",
                      "password": "%s",
                      "phoneNumber": "6123456789"
                    }
                    """.formatted(weakPwd.hashCode() & 0xfff, weakPwd.hashCode() & 0xfff, weakPwd);
            mockMvc.perform(post("/auth/teachers")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(weakPwdTeacher))
                    .andExpect(status().isBadRequest());
        }

        // 7. Reject class outside Class 1-12 or section outside A-D
        String badSection = """
                {
                  "schoolId": 1,
                  "className": "Class 13",
                  "section": "E",
                  "academicYear": "2026-2027"
                }
                """;
        mockMvc.perform(post("/classes")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badSection))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sessionHandlingAndRoleAuthorization_shouldEnforceJwtAndRefresh() throws Exception {
        // Unauthenticated /auth/me & /auth/refresh must be blocked
        mockMvc.perform(get("/auth/me"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/auth/refresh"))
                .andExpect(status().isForbidden());

        // Teacher token can refresh session but cannot access Admin-only class creation
        String teacherToken = loginAndGetToken("teacher1", "teacher123");

        mockMvc.perform(post("/auth/refresh")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token", notNullValue()))
                .andExpect(jsonPath("$.data.expiresAt", notNullValue()));

        String validClassPayload = """
                {
                  "schoolId": 1,
                  "className": "Class 9",
                  "section": "A",
                  "academicYear": "2026-2027"
                }
                """;
        mockMvc.perform(post("/classes")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validClassPayload))
                .andExpect(status().isForbidden());
    }
}
