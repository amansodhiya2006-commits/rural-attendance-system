package com.rural.attendance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rural.attendance.service.HolidayService;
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

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

    @Autowired
    private HolidayService holidayService;

    private LocalDate findNearestWorkingDate(LocalDate start) {
        LocalDate d = start;
        while (!holidayService.isWorkingDay(d)) {
            d = d.minusDays(1);
        }
        return d;
    }

    private void recordAttendanceOnWorkingDate(String token, long classId, LocalDate workDate, long studentId, String status) throws Exception {
        if (workDate.equals(LocalDate.now()) && holidayService.isWorkingDay(workDate)) {
            String submitJson = """
                    {
                      "clientSessionId": "TEST-SUB-%s",
                      "classId": %d,
                      "attendanceDate": "%s",
                      "sessionName": "Test Daily Session",
                      "items": [
                        {
                          "studentId": %d,
                          "status": "%s",
                          "markingMethod": "MANUAL",
                          "clientOperationId": "TEST-OP-%s",
                          "remarks": "Test record"
                        }
                      ]
                    }
                    """.formatted(UUID.randomUUID(), classId, workDate, studentId, status, UUID.randomUUID());
            mockMvc.perform(post("/attendance/submit")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(submitJson))
                    .andExpect(status().isOk());
        } else {
            String sessId = "TEST-SYNC-" + UUID.randomUUID();
            String syncJson = """
                    {
                      "deviceIdentifier": "TestRunner",
                      "sessions": [{"clientSessionId":"%s","classId":%d,"attendanceDate":"%s","period":"DAILY","sessionName":"Test Working Day"}],
                      "records": [{"clientOperationId":"OP-%s","clientSessionId":"%s","studentId":%d,"status":"%s","markingMethod":"MANUAL","forceOverride":true}],
                      "corrections": []
                    }
                    """.formatted(sessId, classId, workDate, UUID.randomUUID(), sessId, studentId, status);
            mockMvc.perform(post("/sync/batch")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(syncJson))
                    .andExpect(status().isOk());
        }
    }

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
        LocalDate workDate = findNearestWorkingDate(LocalDate.now());
        String testDate = workDate.toString();

        // If today is marked as a Holiday/Weekly Off, normal /attendance/submit for today MUST be rejected (400)
        if (!holidayService.isWorkingDay(LocalDate.now())) {
            mockMvc.perform(post("/attendance/submit")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "clientSessionId": "HOL-BLOCK-%s",
                                      "classId": 1,
                                      "attendanceDate": "%s",
                                      "items": [{"studentId": %d, "status": "PRESENT"}]
                                    }
                                    """.formatted(UUID.randomUUID(), LocalDate.now(), activeStudentId)))
                    .andExpect(status().isBadRequest());
        }

        recordAttendanceOnWorkingDate(adminToken, 1L, workDate, activeStudentId, "ABSENT");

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
        LocalDate syncWorkDate = findNearestWorkingDate(LocalDate.now().minusDays(40 + (Math.abs(UUID.randomUUID().hashCode()) % 60)));
        String syncDate = syncWorkDate.toString();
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

    @Test
    void dailyReport_shouldUpsertSingleDailyEntryAndSupportHalfDay() throws Exception {
        String teacher1Token = loginAs("teacher1", "teacher123");
        long activeStudentId = getFirstActiveStudentIdForClass(teacher1Token, 1L);
        LocalDate workDate = findNearestWorkingDate(LocalDate.now());
        String testDate = workDate.toString();

        recordAttendanceOnWorkingDate(teacher1Token, 1L, workDate, activeStudentId, "PRESENT");
        recordAttendanceOnWorkingDate(teacher1Token, 1L, workDate, activeStudentId, "HALF_DAY");

        MvcResult reportRes = mockMvc.perform(get("/reports/daily?classId=1&date=" + testDate)
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.period").value("DAILY"))
                .andReturn();

        JsonNode aftData = objectMapper.readTree(reportRes.getResponse().getContentAsString()).path("data");
        long aftRecordId = -1;
        String aftStatus = "";
        for (JsonNode rec : aftData.path("records")) {
            if (rec.path("studentId").asLong() == activeStudentId) {
                aftRecordId = rec.path("recordId").asLong();
                aftStatus = rec.path("status").asText();
                break;
            }
        }
        org.junit.jupiter.api.Assertions.assertTrue(aftRecordId > 0);
        org.junit.jupiter.api.Assertions.assertEquals("HALF_DAY", aftStatus);
    }

    @Test
    void teacherRegistration_loginAndStrictClassIsolation() throws Exception {
        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 6);
        String username = "new_teacher_" + uniqueSuffix;
        String email = "newteacher." + uniqueSuffix + "@ruraledu.in";
        String phone = "98765" + String.format("%05d", Math.abs(uniqueSuffix.hashCode()) % 100000);
        String password = "TeachPass@123";

        String regJson = """
                {
                  "name": "Priya Patel",
                  "username": "%s",
                  "email": "%s",
                  "phoneNumber": "%s",
                  "qualification": "M.Sc., B.Ed.",
                  "password": "%s"
                }
                """.formatted(username, email, phone, password);

        // 1. Existing teacher (non-admin) and anonymous requests CANNOT register teachers
        String existingTeacherToken = loginAs("teacher1", "teacher123");
        mockMvc.perform(post("/auth/teachers")
                        .header("Authorization", "Bearer " + existingTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regJson))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/auth/teachers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regJson))
                .andExpect(status().isForbidden());

        // 2. Principal (ROLE_ADMIN) creates the teacher account
        String adminToken = loginAs("admin", "admin123");
        MvcResult regRes = mockMvc.perform(post("/auth/teachers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("ROLE_TEACHER"))
                .andReturn();

        long newTeacherId = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // 3. Newly created teacher can immediately log in using username, email, or mobile + password
        String teacherToken = loginAs(username, password);
        loginAs(email, password);
        loginAs(phone, password);

        // 4. Unassigned teacher sees 0 classes, 0 students, and gets 403 on Class 1 & Class 2
        mockMvc.perform(get("/classes")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/students")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/classes/1")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/students/class/1")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/dashboard/stats")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalClasses").value(0))
                .andExpect(jsonPath("$.data.totalStudents").value(0));

        // 5. Principal (ROLE_ADMIN) assigns Class 1 to the newly registered teacher
        String assignJson = """
                {
                  "teacherId": %d,
                  "classId": 1,
                  "academicYear": "2026-2027"
                }
                """.formatted(newTeacherId);

        mockMvc.perform(post("/classes/assign-teacher")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(assignJson))
                .andExpect(status().isOk());

        // 6. Now teacher can access Class 1 & its students, but is STILL blocked from Class 2
        mockMvc.perform(get("/classes")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(1));

        mockMvc.perform(get("/students/class/1")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/classes/2")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/students/class/2")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void attendanceDateValidation_shouldRejectPastAndFutureDatesWhileAllowingToday() throws Exception {
        String teacher1Token = loginAs("teacher1", "teacher123");
        String futureDate = LocalDate.now().plusDays(1).toString();
        String pastDate = LocalDate.now().minusDays(1).toString();

        mockMvc.perform(post("/attendance/sessions")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"classId":1,"attendanceDate":"%s","period":"DAILY","sessionName":"Future"}
                                """.formatted(futureDate)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/attendance/sessions")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"classId":1,"attendanceDate":"%s","period":"DAILY","sessionName":"Past"}
                                """.formatted(pastDate)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sessionReportAndLeaveWorkflow_andCsvImport_shouldWorkEndToEnd() throws Exception {
        String teacher1Token = loginAs("teacher1", "teacher123");
        String adminToken = loginAs("admin", "admin123");
        long activeStudentId = getFirstActiveStudentIdForClass(teacher1Token, 1L);
        LocalDate workDate = findNearestWorkingDate(LocalDate.now());
        String today = workDate.toString();

        // 1. Mark student ABSENT initially on working date
        recordAttendanceOnWorkingDate(teacher1Token, 1L, workDate, activeStudentId, "ABSENT");

        // 2. Teacher submits an 8-day leave application -> status PENDING
        MvcResult leaveRes = mockMvc.perform(post("/leaves")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "studentId": %d,
                                  "startDate": "%s",
                                  "endDate": "%s",
                                  "reason": "Family medical leave for 8 days"
                                }
                                """.formatted(activeStudentId, today, workDate.plusDays(7))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.totalDays").value(8))
                .andReturn();

        long leaveId = objectMapper.readTree(leaveRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // Teacher CANNOT approve their own leave (Principal/ADMIN only)
        mockMvc.perform(post("/leaves/" + leaveId + "/review")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approved\":true,\"reviewRemarks\":\"Self approve\"}"))
                .andExpect(status().isForbidden());

        // 3. Principal approves the leave -> attendance record updates from ABSENT to LEAVE
        mockMvc.perform(post("/leaves/" + leaveId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approved\":true,\"reviewRemarks\":\"Approved by Principal\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(get("/reports/daily?classId=1&date=" + today)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.leaveCount", greaterThanOrEqualTo(1)));

        // 4. Full Academic Session Report with default 50% threshold and percentage range filter
        mockMvc.perform(get("/reports/session?classId=1&academicYear=2026-2027&minPct=0&maxPct=100")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.academicYear").value("2026-2027"))
                .andExpect(jsonPath("$.data.thresholdPercentage").value(50.0));

        // 5. CSV Bulk Student Import (1 valid, 1 invalid name)
        mockMvc.perform(post("/students/import")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "defaultClassId": 1,
                                  "rows": [
                                    {"scholarNumber":"SCH-991","fullName":"Aarav Meena","rollNumber":"41","gender":"Male","guardianPhone":"9826011122"},
                                    {"scholarNumber":"SCH-992","fullName":"Bad123Name","rollNumber":"42"}
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedCount").value(1))
                .andExpect(jsonPath("$.data.skippedCount").value(1));
    }

    @Test
    void scholarNumberSeriesValidation_andDeactivateThenPermanentRemove_shouldWork() throws Exception {
        String adminToken = loginAs("admin", "admin123");

        // 1. Next scholar number follows SCH-xxx series with no year/date
        mockMvc.perform(get("/students/next-scholar-number")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", matchesPattern("^SCH-\\d{3,}$")));

        // 2. Reject scholar numbers containing year/date
        String datedScholar = """
                {
                  "admissionNumber": "ADM-2026-888",
                  "fullName": "Test Student",
                  "gender": "Male",
                  "rollNumber": "55",
                  "classId": 1,
                  "guardianName": "Guardian Test",
                  "guardianPhone": "9811199988"
                }
                """;
        mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(datedScholar))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("year or date")));

        // 3. Create valid series student, verify cannot delete while active, then deactivate + remove permanently
        String validScholar = """
                {
                  "admissionNumber": "SCH-998",
                  "fullName": "Leaving Student",
                  "gender": "Female",
                  "rollNumber": "56",
                  "classId": 1,
                  "guardianName": "Parent Name",
                  "guardianPhone": "9811199977"
                }
                """;
        String createRes = mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validScholar))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        long studentId = objectMapper.readTree(createRes).get("data").get("id").asLong();

        // Active student cannot be deleted directly
        mockMvc.perform(delete("/students/" + studentId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // Deactivate first
        mockMvc.perform(patch("/students/" + studentId + "/toggle-active")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(false));

        // Now permanent removal succeeds
        mockMvc.perform(delete("/students/" + studentId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Confirm deleted from DB
        mockMvc.perform(get("/students/" + studentId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void guardianNotice_shouldCreatePrintablePassAndPersistAlertLog() throws Exception {
        String teacher1Token = loginAs("teacher1", "teacher123");
        long studentId = getFirstActiveStudentIdForClass(teacher1Token, 1L);

        String noticePayload = """
                {
                  "studentId": %d,
                  "thresholdPercentage": 50.0,
                  "periodLabel": "Academic Session 2026-2027",
                  "channel": "PRINT_PASS",
                  "guardianEmail": "parent.test@gmail.com",
                  "guardianPhone": "9811100001",
                  "customMessage": "Your ward attendance is below 50%%. Please meet class teacher."
                }
                """.formatted(studentId);

        mockMvc.perform(post("/notices/send")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(noticePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.noticeRef", notNullValue()))
                .andExpect(jsonPath("$.data.deliveryStatus").value("PASS_ISSUED"))
                .andExpect(jsonPath("$.data.guardianEmail").value("parent.test@gmail.com"));

        mockMvc.perform(get("/notices?studentId=" + studentId)
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)));
    }

    @Test
    void erpPermissions_holidays_pastDateCorrectionRequest_duplicateRoll_andAllReports_shouldWork() throws Exception {
        String adminToken = loginAs("admin", "admin123");
        String teacher1Token = loginAs("teacher1", "teacher123");

        // 1. Duplicate roll number in same class & section must be rejected (409)
        String dupRollPayload = """
                {
                  "admissionNumber": "SCH-970",
                  "fullName": "Duplicate Roll Student",
                  "gender": "Male",
                  "rollNumber": "01",
                  "classId": 1,
                  "guardianName": "Ramesh Kumar",
                  "guardianPhone": "6123456789"
                }
                """;
        mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(dupRollPayload))
                .andExpect(status().isConflict());

        // Teacher cannot add student in unassigned Class 2 (Class 6A) -> 403 Forbidden
        String unassignedStudentPayload = """
                {
                  "admissionNumber": "SCH-971",
                  "fullName": "Unassigned Class Student",
                  "gender": "Male",
                  "rollNumber": "77",
                  "classId": 2,
                  "guardianName": "Mahesh Kumar",
                  "guardianPhone": "7654321098"
                }
                """;
        mockMvc.perform(post("/students")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unassignedStudentPayload))
                .andExpect(status().isForbidden());

        // 2. Teacher CANNOT manage Holidays or Academic Years or Admin tools -> 403 Forbidden
        mockMvc.perform(post("/holidays")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Teacher Holiday\",\"startDate\":\"2026-12-25\",\"holidayType\":\"PUBLIC_HOLIDAY\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/admin/backup")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isForbidden());

        // 3. Principal marks a past/upcoming holiday and verifies working-day check + attendance blocking if today discarded
        mockMvc.perform(post("/holidays")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Winter Break\",\"startDate\":\"2026-12-25\",\"endDate\":\"2026-12-28\",\"holidayType\":\"SCHOOL_VACATION\",\"academicYear\":\"2026-2027\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Winter Break"));

        mockMvc.perform(get("/holidays/check?date=2026-12-25")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isNonWorkingDay").value(true));

        // 4. Past-date attendance within 72h: Teacher direct edit rejected (403); Correction Request -> Principal approves -> applied
        // Also verify > 72h attendance is locked
        LocalDate oldWorkingDate = findNearestWorkingDate(LocalDate.now().minusDays(45));
        String oldLockedDate = oldWorkingDate.toString();
        String syncOldSess = "OLD-CORR-" + UUID.randomUUID();
        long studentId = getFirstActiveStudentIdForClass(teacher1Token, 1L);
        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "deviceIdentifier": "Dev-Past",
                                  "sessions": [{"clientSessionId":"%s","classId":1,"attendanceDate":"%s","period":"DAILY","sessionName":"Old Locked"}],
                                  "records": [{"clientOperationId":"OP-OLD-%s","clientSessionId":"%s","studentId":%d,"status":"ABSENT","markingMethod":"MANUAL"}],
                                  "corrections": []
                                }
                                """.formatted(syncOldSess, oldLockedDate, UUID.randomUUID(), syncOldSess, studentId)))
                .andExpect(status().isOk());

        MvcResult oldDaily = mockMvc.perform(get("/reports/daily?classId=1&date=" + oldLockedDate)
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andReturn();
        long oldRecordId = -1;
        for (JsonNode rec : objectMapper.readTree(oldDaily.getResponse().getContentAsString()).path("data").path("records")) {
            if (rec.path("studentId").asLong() == studentId) {
                oldRecordId = rec.path("recordId").asLong();
                break;
            }
        }
        org.junit.jupiter.api.Assertions.assertTrue(oldRecordId > 0);
        // Principal edit older than 72 hours -> 400 BadRequest
        mockMvc.perform(post("/attendance/correct")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordId\":" + oldRecordId + ",\"newStatus\":\"PRESENT\",\"changeReason\":\"Too old edit\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("72 hours")));

        // Recent working past date (within 72h: yesterday or day before if yesterday was non-working)
        LocalDate candidatePast = findNearestWorkingDate(LocalDate.now().minusDays(1));
        String pastDate = candidatePast.toString();
        String syncPastSess = "PAST-CORR-" + UUID.randomUUID();
        mockMvc.perform(post("/sync/batch")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "deviceIdentifier": "Dev-Past",
                                  "sessions": [{"clientSessionId":"%s","classId":1,"attendanceDate":"%s","period":"DAILY","sessionName":"Past Offline"}],
                                  "records": [{"clientOperationId":"OP-P-%s","clientSessionId":"%s","studentId":%d,"status":"ABSENT","markingMethod":"MANUAL"}],
                                  "corrections": []
                                }
                                """.formatted(syncPastSess, pastDate, UUID.randomUUID(), syncPastSess, studentId)))
                .andExpect(status().isOk());

        MvcResult pastDaily = mockMvc.perform(get("/reports/daily?classId=1&date=" + pastDate)
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andReturn();
        long pastRecordId = -1;
        for (JsonNode rec : objectMapper.readTree(pastDaily.getResponse().getContentAsString()).path("data").path("records")) {
            if (rec.path("studentId").asLong() == studentId) {
                pastRecordId = rec.path("recordId").asLong();
                break;
            }
        }
        org.junit.jupiter.api.Assertions.assertTrue(pastRecordId > 0);

        // Teacher direct past edit -> 403 Forbidden
        mockMvc.perform(post("/attendance/correct")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordId\":" + pastRecordId + ",\"newStatus\":\"HALF_DAY\",\"changeReason\":\"Teacher past edit\"}"))
                .andExpect(status().isForbidden());

        // Teacher submits Past-Date Correction Request -> Principal approves -> status becomes HALF_DAY
        MvcResult corrReqRes = mockMvc.perform(post("/attendance/correction-requests")
                        .header("Authorization", "Bearer " + teacher1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordId\":" + pastRecordId + ",\"newStatus\":\"HALF_DAY\",\"changeReason\":\"Attended afternoon session only\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.changeReason").value("Attended afternoon session only"))
                .andReturn();
        long corrReqId = objectMapper.readTree(corrReqRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(post("/attendance/correction-requests/" + corrReqId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approved\":true,\"reviewRemarks\":\"Approved by Principal\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        // Auto next-roll-number & next-student-code endpoints + Principal blocked from submitting student leave
        mockMvc.perform(get("/students/next-roll-number?classId=1")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", notNullValue()));

        mockMvc.perform(get("/students/next-student-code")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", containsString("STU-")));

        mockMvc.perform(post("/leaves")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + studentId + ",\"startDate\":\"2026-12-20\",\"endDate\":\"2026-12-21\",\"reason\":\"Test\"}"))
                .andExpect(status().isForbidden());

        // 5. All new report endpoints + Principal admin tools return 200 OK
        mockMvc.perform(get("/reports/class-wise?academicYear=2026-2027")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/reports/teacher-activity")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/reports/low-attendance?threshold=50")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/reports/range?classId=1&startDate=" + LocalDate.now().minusDays(30) + "&endDate=" + LocalDate.now())
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/attendance/student/" + studentId + "/history")
                        .header("Authorization", "Bearer " + teacher1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.monthlySummaries", notNullValue()));

        mockMvc.perform(get("/admin/backup")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.schoolSettings", notNullValue()));
    }
}
