package com.habittracker.admin;

import com.habittracker.admin.dto.UpdateUserRoleRequest;
import com.habittracker.admin.dto.UpdateUserStatusRequest;
import com.habittracker.auth.dto.LoginRequest;
import com.habittracker.auth.dto.RegisterRequest;
import com.habittracker.config.AdminInitializer;
import com.habittracker.config.AdminProperties;
import com.habittracker.habit.FrequencyType;
import com.habittracker.habit.HabitLogRepository;
import com.habittracker.habit.HabitRepository;
import com.habittracker.habit.dto.CheckInRequest;
import com.habittracker.habit.dto.CreateHabitRequest;
import com.habittracker.user.Role;
import com.habittracker.user.User;
import com.habittracker.user.UserRepository;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class AdminControllerIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HabitRepository habitRepository;

    @Autowired
    private HabitLogRepository habitLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String adminToken;
    private String userToken;
    private Long adminId;
    private Long regularUserId;
    private Integer userHabitId;

    @BeforeEach
    void setUp() {
        RestAssured.port = port;
        habitLogRepository.deleteAll();
        habitRepository.deleteAll();
        userRepository.deleteAll();

        // Create Admin via AdminInitializer directly
        AdminProperties props = new AdminProperties();
        props.setEnabled(true);
        props.setEmail("admin@habittracker.local");
        props.setPassword("AdminPass123!");
        props.setName("Platform Admin");
        new AdminInitializer(props, userRepository, passwordEncoder)
                .run(new DefaultApplicationArguments());

        User admin = userRepository.findByEmail("admin@habittracker.local").orElseThrow();
        adminId = admin.getId();

        adminToken = given()
                .contentType(ContentType.JSON)
                .body(LoginRequest.builder()
                        .email("admin@habittracker.local")
                        .password("AdminPass123!")
                        .build())
                .when()
                .post("/api/v1/auth/login")
                .then()
                .statusCode(200)
                .body("data.user.role", equalTo("ADMIN"))
                .extract()
                .path("data.accessToken");

        // Register a regular user
        userToken = given()
                .contentType(ContentType.JSON)
                .body(RegisterRequest.builder()
                        .name("Regular User")
                        .email("user@example.com")
                        .password("UserPass123!")
                        .build())
                .when()
                .post("/api/v1/auth/register")
                .then()
                .statusCode(201)
                .body("data.user.role", equalTo("USER"))
                .body("data.user.active", equalTo(true))
                .extract()
                .path("data.accessToken");

        regularUserId = userRepository.findByEmail("user@example.com").orElseThrow().getId();

        // Create a habit & check-in for the regular user
        userHabitId = given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(CreateHabitRequest.builder()
                        .name("Evening Reading")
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
                .body(CheckInRequest.builder().completed(true).build())
                .when()
                .put("/api/v1/habits/" + userHabitId + "/logs/" + LocalDate.now())
                .then()
                .statusCode(200);
    }

    @Test
    @DisplayName("Regular users receive 403 Forbidden on admin endpoints")
    void shouldRejectNonAdminUsers() {
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/admin/overview")
                .then()
                .statusCode(403);

        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/admin/users")
                .then()
                .statusCode(403);

        given()
                .header("Authorization", "Bearer " + userToken)
                .contentType(ContentType.JSON)
                .body(UpdateUserStatusRequest.builder().active(false).build())
                .when()
                .patch("/api/v1/admin/users/" + adminId + "/status")
                .then()
                .statusCode(403);
    }

    @Test
    @DisplayName("Admin views anonymized overview and statuses without exposing PII or habit details")
    void shouldReturnAdminOverviewAndAnonymizedUserStatuses() {
        given()
                .header("Authorization", "Bearer " + adminToken)
                .when()
                .get("/api/v1/admin/overview")
                .then()
                .statusCode(200)
                .body("data.totalUsers", equalTo(2))
                .body("data.activeUsers", equalTo(2))
                .body("data.adminUsers", equalTo(1))
                .body("data.totalHabits", equalTo(1))
                .body("data.totalCheckInsToday", equalTo(1));

        String usersJson = given()
                .header("Authorization", "Bearer " + adminToken)
                .queryParam("search", String.valueOf(regularUserId))
                .when()
                .get("/api/v1/admin/users")
                .then()
                .statusCode(200)
                .body("data.size()", equalTo(1))
                .body("data[0].id", equalTo(regularUserId.intValue()))
                .body("data[0].activityStatus", equalTo("ACTIVE_TODAY"))
                .body("data[0].activeHabits", equalTo(1))
                .body("data[0].todayCompletedCount", equalTo(1))
                .body("data[0].todayCompletionRate", equalTo(100.0f))
                .body("data[0].email", nullValue())
                .body("data[0].name", nullValue())
                .extract()
                .asString();

        assertFalse(usersJson.contains("user@example.com"));
        assertFalse(usersJson.contains("Regular User"));
        assertFalse(usersJson.contains("Evening Reading"));

        // Per-user habit inspection endpoint must not be available to admin
        given()
                .header("Authorization", "Bearer " + adminToken)
                .when()
                .get("/api/v1/admin/users/" + regularUserId + "/habits")
                .then()
                .statusCode(anyOf(equalTo(404), equalTo(405)));
    }

    @Test
    @DisplayName("Admin can deactivate user, blocking login and existing tokens, and reactivate them")
    void shouldDeactivateAndReactivateUser() {
        // Deactivate regular user
        given()
                .header("Authorization", "Bearer " + adminToken)
                .contentType(ContentType.JSON)
                .body(UpdateUserStatusRequest.builder().active(false).build())
                .when()
                .patch("/api/v1/admin/users/" + regularUserId + "/status")
                .then()
                .statusCode(200)
                .body("data.active", equalTo(false));

        // Existing token is rejected
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/v1/habits")
                .then()
                .statusCode(401);

        // Login is blocked with 403
        given()
                .contentType(ContentType.JSON)
                .body(LoginRequest.builder()
                        .email("user@example.com")
                        .password("UserPass123!")
                        .build())
                .when()
                .post("/api/v1/auth/login")
                .then()
                .statusCode(403)
                .body("message", containsString("deactivated"));

        // Admin cannot deactivate self
        given()
                .header("Authorization", "Bearer " + adminToken)
                .contentType(ContentType.JSON)
                .body(UpdateUserStatusRequest.builder().active(false).build())
                .when()
                .patch("/api/v1/admin/users/" + adminId + "/status")
                .then()
                .statusCode(400);

        // Reactivate user and promote role
        given()
                .header("Authorization", "Bearer " + adminToken)
                .contentType(ContentType.JSON)
                .body(UpdateUserStatusRequest.builder().active(true).build())
                .when()
                .patch("/api/v1/admin/users/" + regularUserId + "/status")
                .then()
                .statusCode(200)
                .body("data.active", equalTo(true));

        given()
                .header("Authorization", "Bearer " + adminToken)
                .contentType(ContentType.JSON)
                .body(UpdateUserRoleRequest.builder().role(Role.ADMIN).build())
                .when()
                .patch("/api/v1/admin/users/" + regularUserId + "/role")
                .then()
                .statusCode(200)
                .body("data.role", equalTo("ADMIN"));

        User promoted = userRepository.findById(regularUserId).orElseThrow();
        assertEquals(Role.ADMIN, promoted.getRole());
        assertTrue(promoted.isActive());
    }
}
