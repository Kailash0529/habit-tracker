package com.habittracker.admin.dto;

import com.habittracker.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Anonymized account status response for admin role/status updates (excludes PII).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserAccountDto {
    private Long id;
    private Role role;
    private boolean active;
    private Instant createdAt;
    private Instant lastLoginAt;
}
