package com.habittracker.admin.dto;

import com.habittracker.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Privacy-preserving user status summary for administrators (excludes PII and habit content).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserStatusDto {
    private Long id;
    private Role role;
    private boolean active;
    private String activityStatus;
    private Instant createdAt;
    private Instant lastLoginAt;
    private LocalDate lastActivityDate;
    private int totalHabits;
    private int activeHabits;
    private int archivedHabits;
    private int todayScheduledCount;
    private int todayCompletedCount;
    private double todayCompletionRate;
    private long totalCompletedLogs;
}
