package com.rural.attendance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AttendanceSyncAndReportTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAs(String username, String password) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("username", username, "password", password));
        MvcResult result = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    private long getFirstActiveStudentIdForClass(String token, long classId) throws Exception {
        MvcResult res = mockMvc.perform(get("/students/class/" + classId + "?activeOnly=true")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode list = objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
        org.junit.jupiter.api.Assertions.assertTrue(list.isArray() && list.size() > 0, "Expected active student in class " + classId);
        return list.get(0).path("id").asLong();
    }

    @Test
    void teacherClassAuthorization_shouldBlockUnassignedClassAccess() throws Exception {
        // teacher1 is assigned to Class 5A (id=1) and Class 7A (id=3), NOT Class 6A (id=2)
        String teacher1Token = loginAs("teacher1", "teacher123");

        mockMvc.perform(get("/reports/daily?classId=1")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.classId").value(1));

        mockMvc.perform(get("/reports/daily?classId=2")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void dailyReport_shouldReturnRecordIdAndAllowCorrectionWithAuditLog() throws Exception {
        String adminToken = loginAs("admin", "admin123");
        long activeStudentId = getFirstActiveStudentIdForClass(adminToken, 1L);
        String testDate = LocalDate.now().plusDays(15).toString();
        String clientSessId = "TEST-CORR-SESS-" + UUID.randomUUID();
        String clientOpId = "TEST-CORR-OP-" + UUID.randomUUID();

        // Create and submit attendance for active student in Class 5A (classId=1)
        String submitJson = """
                {
                  "clientSessionId": "%s",
                  "classId": 1,
                  "attendanceDate": "%s",
                  "period": "DAILY",
                  "sessionName": "Test Correction Session",
                  "items": [
                    {
                      "studentId": %d,
                      "status": "ABSENT",
                      "markingMethod": "MANUAL",
                      "clientOperationId": "%s",
                      "remarks": "Initial absent"
                    }
                  ]
                }
                """.formatted(clientSessId, testDate, activeStudentId, clientOpId);

        mockMvc.perform(post("/attendance/submit")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(submitJson))
                .andExpect(status().isOk());

        // Fetch Daily Report and extract real recordId & sessionId
        MvcResult reportRes = mockMvc.perform(get("/reports/daily?classId=1&date=" + testDate)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionId", notNullValue()))
                .andReturn();

        JsonNode reportData = objectMapper.readTree(reportRes.getResponse().getContentAsString()).path("data");
        long sessionId = reportData.path("sessionId").asLong();
        long recordId = -1;
        for (JsonNode rec : reportData.path("records")) {
            if (rec.path("studentId").asLong() == activeStudentId) {
                recordId = rec.path("recordId").asLong();
                break;
            }
        }
        org.junit.jupiter.api.Assertions.assertTrue(recordId > 0, "DailyReportDto must include real recordId");

        // Correct status from ABSENT -> PRESENT
        String correctionJson = """
                {
                  "recordId": %d,
                  "newStatus": "PRESENT",
                  "changeReason": "Student arrived with principal note",
                  "clientOperationId": "CORR-%s"
                }
                """.formatted(recordId, UUID.randomUUID());

        mockMvc.perform(post("/attendance/correct")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(correctionJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PRESENT"));

        // Verify Audit Log was recorded
        mockMvc.perform(get("/attendance/sessions/" + sessionId + "/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data[0].previousStatus").value("ABSENT"))
                .andExpect(jsonPath("$.data[0].newStatus").value("PRESENT"));
    }

    @Test
    void batchSync_shouldSupportIdempotencyConflictDetectionAndForceOverride() throws Exception {
        String teacher1Token = loginAs("teacher1", "teacher123");
        long activeStudentId = getFirstActiveStudentIdForClass(teacher1Token, 1L);
        String syncDate = LocalDate.now().plusDays(20).toString();
        String sessId = "SYNC-SESS-" + UUID.randomUUID();
        String opId1 = "SYNC-OP1-" + UUID.randomUUID();

        String initialSync = """
                {
                  "deviceIdentifier": "TestDevice-01",
                  "sessions": [
                    {
                      "clientSessionId": "%s",
                      "classId": 1,
                      "attendanceDate": "%s",
                      "period": "DAILY",
                      "sessionName": "Offline Sync Session"
                    }
                  ],
                  "records": [
                    {
                      "clientOperationId": "%s",
                      "clientSessionId": "%s",
                      "studentId": %d,
                      "status": "PRESENT",
                      "markingMethod": "QR_SCAN",
                      "remarks": "Synced from device 1"
                    }
                  ],
                  "corrections": []
                }
                """.formatted(sessId, syncDate, opId1, sessId, activeStudentId);

        // 1. First sync succeeds
        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(initialSync))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acknowledgedCount").value(2))
                .andExpect(jsonPath("$.data.conflictCount").value(0));

        // 2. Retrying exact same operation ID is idempotent
        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(initialSync))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acknowledgedCount").value(2))
                .andExpect(jsonPath("$.data.conflictCount").value(0));

        // 3. Different operation ID with conflicting status for same session + student detects CONFLICT
        String conflictingOpId = "SYNC-OP2-" + UUID.randomUUID();
        String conflictSync = """
                {
                  "deviceIdentifier": "TestDevice-02",
                  "sessions": [],
                  "records": [
                    {
                      "clientOperationId": "%s",
                      "clientSessionId": "%s",
                      "studentId": %d,
                      "status": "ABSENT",
                      "markingMethod": "MANUAL",
                      "remarks": "Conflicting offline edit"
                    }
                  ],
                  "corrections": []
                }
                """.formatted(conflictingOpId, sessId, activeStudentId);

        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(conflictSync))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conflictCount").value(1));

        // 4. Resolving conflict with forceOverride=true acknowledges and updates server record
        String overrideSync = """
                {
                  "deviceIdentifier": "TestDevice-02",
                  "sessions": [],
                  "records": [
                    {
                      "clientOperationId": "%s",
                      "clientSessionId": "%s",
                      "studentId": %d,
                      "status": "ABSENT",
                      "markingMethod": "MANUAL",
                      "remarks": "Resolved local override",
                      "forceOverride": true
                    }
                  ],
                  "corrections": []
                }
                """.formatted(conflictingOpId, sessId, activeStudentId);

        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(overrideSync))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acknowledgedCount").value(1))
                .andExpect(jsonPath("$.data.conflictCount").value(0));
    }
}
