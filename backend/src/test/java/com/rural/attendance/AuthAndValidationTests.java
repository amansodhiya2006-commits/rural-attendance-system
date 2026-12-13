package com.rural.attendance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rural.attendance.service.GoogleTokenVerifierService;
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
        // Request OTP for registered mobile number
        MvcResult otpResult = mockMvc.perform(post("/auth/mobile/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"9826022334\"}"))
                .andExpect(status().isOk())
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
                  "password": "password123",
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
                  "admissionNumber": "ADM-2026-991",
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
                  "admissionNumber": "ADM-2026-992",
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
                .andExpect(jsonPath("$.data.guardianPhone", containsString("10-digit")));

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
