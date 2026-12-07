package com.habittracker.habit;

import com.habittracker.auth.dto.RegisterRequest;
import com.habittracker.habit.dto.BackupPayloadDto;
import com.habittracker.habit.dto.CheckInRequest;
import com.habittracker.habit.dto.CreateHabitRequest;
import com.habittracker.user.UserRepository;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class BackupAndRecoveryIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HabitRepository habitRepository;

    @Autowired
    private HabitLogRepository habitLogRepository;

    private String userToken;
    private Integer habitId;

    @BeforeEach
    void setUp() {
        RestAssured.port = port;
        habitLogRepository.deleteAll();
        habitRepository.deleteAll();
        userRepository.deleteAll();

        userToken = given()
                .contentType(ContentType.JSON)
                .body(RegisterRequest.builder()
                        .name("Backup User")
                        .email("backup@example.com")
                        .password("password123")
                        .build())
                .when()
                .post("/api/v1/auth/register")
                .then()
                .statusCode(201)
                .extract()
                .path("data.accessToken");

        habitId = given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(CreateHabitRequest.builder()
                        .name("Drink Water")
                        .description("2L daily")
                        .frequencyType(FrequencyType.DAILY)
                        .build())
                .when()
                .post("/api/v1/habits")
                .then()
                .statusCode(201)
                .extract()
                .path("data.id");

        given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(CheckInRequest.builder().completed(true).note("Hydrated").build())
                .when()
                .put("/api/v1/habits/" + habitId + "/logs/" + LocalDate.now())
                .then()
                .statusCode(200);
    }

    @Test
    @DisplayName("Soft-deleted habit can be restored with all check-in logs intact")
    void shouldSoftDeleteAndRestoreHabitWithLogsIntact() {
        // Delete habit
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .delete("/api/v1/habits/" + habitId)
                .then()
                .statusCode(200);

        // Hidden from normal list, visible in deleted list
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/habits")
                .then()
                .statusCode(200)
                .body("data", hasSize(0));

        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/habits/deleted")
                .then()
                .statusCode(200)
                .body("data", hasSize(1))
                .body("data[0].id", equalTo(habitId));

        // Restore habit
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .post("/api/v1/habits/" + habitId + "/restore")
                .then()
                .statusCode(200)
                .body("data.id", equalTo(habitId))
                .body("data.deletedAt", nullValue());

        // Streak & check-in history are preserved
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/habits/" + habitId + "/stats")
                .then()
                .statusCode(200)
                .body("data.totalCompletedDays", equalTo(1))
                .body("data.currentStreak", equalTo(1));
    }

    @Test
    @DisplayName("User can export JSON backup and idempotently restore habits and logs")
    void shouldExportAndRestoreUserBackup() {
        BackupPayloadDto exported = given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/backup/export")
                .then()
                .statusCode(200)
                .body("data.version", equalTo(1))
                .body("data.habits", hasSize(1))
                .body("data.habits[0].logs", hasSize(1))
                .extract()
                .jsonPath()
                .getObject("data", BackupPayloadDto.class);

        // Wipe user's habits & logs to simulate catastrophic data loss
        habitLogRepository.deleteAll();
        habitRepository.deleteAll();

        // Import backup
        given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(exported)
                .when()
                .post("/api/v1/backup/import")
                .then()
                .statusCode(200)
                .body("data.habitsCreated", equalTo(1))
                .body("data.logsRestored", equalTo(1));

        // Re-importing same backup is idempotent (no duplicate habits or logs)
        given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(exported)
                .when()
                .post("/api/v1/backup/import")
                .then()
                .statusCode(200)
                .body("data.habitsCreated", equalTo(0))
                .body("data.habitsMatched", equalTo(1))
                .body("data.logsRestored", equalTo(0));
    }
}
