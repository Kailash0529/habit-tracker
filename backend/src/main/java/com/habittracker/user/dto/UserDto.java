package com.habittracker.user.dto;

import com.habittracker.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserDto {
    private Long id;
    private String email;
    private String name;
    private Role role;
    private boolean active;
    private Instant createdAt;
    private Instant lastLoginAt;
}
