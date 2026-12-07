package com.habittracker.admin;

import com.habittracker.admin.dto.*;
import com.habittracker.common.TimezoneUtils;
import com.habittracker.common.dto.ApiResponse;
import com.habittracker.security.UserPrincipal;
import com.habittracker.user.dto.UserDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.ZoneId;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin", description = "Administrator endpoints for tracking user status and managing accounts")
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/overview")
    @Operation(summary = "Get platform overview", description = "Returns aggregate user and habit activity metrics")
    public ResponseEntity<ApiResponse<AdminOverviewDto>> getOverview(
            @RequestParam(required = false) String timezone,
            @RequestHeader(value = "X-Timezone", required = false) String headerTimezone) {
        ZoneId zoneId = TimezoneUtils.resolveZoneId(timezone, headerTimezone);
        return ResponseEntity.ok(ApiResponse.ok(adminService.getOverview(zoneId)));
    }

    @GetMapping("/users")
    @Operation(summary = "List users and activity status", description = "Returns all users with habit progress, login, and activity status")
    public ResponseEntity<ApiResponse<List<AdminUserStatusDto>>> getUsersStatus(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String timezone,
            @RequestHeader(value = "X-Timezone", required = false) String headerTimezone) {
        ZoneId zoneId = TimezoneUtils.resolveZoneId(timezone, headerTimezone);
        return ResponseEntity.ok(ApiResponse.ok(adminService.getUsersStatus(zoneId, search, status)));
    }

    @GetMapping("/users/{id}/habits")
    @Operation(summary = "Inspect user habits", description = "Returns habit details, streaks, and completion rates for a specific user")
    public ResponseEntity<ApiResponse<List<AdminUserHabitDto>>> getUserHabits(
            @PathVariable Long id,
            @RequestParam(required = false) String timezone,
            @RequestHeader(value = "X-Timezone", required = false) String headerTimezone) {
        ZoneId zoneId = TimezoneUtils.resolveZoneId(timezone, headerTimezone);
        return ResponseEntity.ok(ApiResponse.ok(adminService.getUserHabits(id, zoneId)));
    }

    @PatchMapping("/users/{id}/status")
    @Operation(summary = "Update user active status", description = "Activates or deactivates a user account")
    public ResponseEntity<ApiResponse<UserDto>> updateUserStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        UserDto updated = adminService.updateUserStatus(id, request.getActive(), principal.getId());
        String msg = updated.isActive() ? "User activated successfully" : "User deactivated successfully";
        return ResponseEntity.ok(ApiResponse.ok(msg, updated));
    }

    @PatchMapping("/users/{id}/role")
    @Operation(summary = "Update user role", description = "Updates a user's role between USER and ADMIN")
    public ResponseEntity<ApiResponse<UserDto>> updateUserRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRoleRequest request) {
        UserDto updated = adminService.updateUserRole(id, request.getRole(), principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("User role updated successfully", updated));
    }
}
